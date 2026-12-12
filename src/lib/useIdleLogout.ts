'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export const IDLE_TIMEOUT_MS = 15 * 60 * 1000;
export const IDLE_WARNING_MS = 60 * 1000;
const KEEPALIVE_INTERVAL_MS = 3 * 60 * 1000;
const LAST_ACTIVITY_STORAGE_KEY = 'arielmc_idle_last_activity_v1';

export function buildTimeoutLoginUrl(pathname: string, search = ''): string {
  const cleanPath = pathname && pathname.startsWith('/') && !pathname.startsWith('//') ? pathname : '/';
  if (cleanPath === '/login' || cleanPath.startsWith('/login?')) {
    return '/login?reason=timeout';
  }
  const fullTarget = `${cleanPath}${search || ''}`;
  if (fullTarget === '/') {
    return '/login?reason=timeout';
  }
  return `/login?reason=timeout&next=${encodeURIComponent(fullTarget)}`;
}

export interface UseIdleLogoutOptions {
  enabled: boolean;
  timeoutMs?: number;
  warningMs?: number;
  onTimeout: () => void | Promise<void>;
  onKeepAlive?: () => boolean | void | Promise<boolean | void>;
  onCheckServerRemainingMs?: () => Promise<number | null>;
}

/**
 * Automatically logs out after 15 minutes of inactivity, showing a 60-second
 * countdown banner at minute 14 and performing a passive server freshness check
 * so active sessions on sibling *.arielmc.com subdomains are never killed early.
 */
export function useIdleLogout({
  enabled,
  timeoutMs = IDLE_TIMEOUT_MS,
  warningMs = IDLE_WARNING_MS,
  onTimeout,
  onKeepAlive,
  onCheckServerRemainingMs,
}: UseIdleLogoutOptions) {
  const [warningSecondsRemaining, setWarningSecondsRemaining] = useState<number | null>(null);
  const onTimeoutRef = useRef(onTimeout);
  const onKeepAliveRef = useRef(onKeepAlive);
  const onCheckRef = useRef(onCheckServerRemainingMs);
  const staySignedInFnRef = useRef<() => void>(() => {});

  onTimeoutRef.current = onTimeout;
  onKeepAliveRef.current = onKeepAlive;
  onCheckRef.current = onCheckServerRemainingMs;

  useEffect(() => {
    if (!enabled) {
      setWarningSecondsRemaining(null);
      return;
    }

    let lastActivityAt = Date.now();
    let lastKeepAliveAt = Date.now();
    let lastPassiveCheckAt = 0;
    let checkingPassive = false;
    let loggedOut = false;

    const writeSharedActivity = (ts: number) => {
      try {
        localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(ts));
      } catch {
        // ignore storage errors
      }
    };

    const readSharedActivity = (): number => {
      try {
        const raw = localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
        const parsed = raw ? Number(raw) : NaN;
        if (Number.isFinite(parsed) && parsed > lastActivityAt) {
          return parsed;
        }
      } catch {
        // ignore
      }
      return lastActivityAt;
    };

    writeSharedActivity(lastActivityAt);

    const triggerTimeout = () => {
      if (loggedOut) return;
      loggedOut = true;
      setWarningSecondsRemaining(null);
      void onTimeoutRef.current();
    };

    const syncFromPassiveServer = async (): Promise<'ACTIVE_ELSEWHERE' | 'PROCEED' | 'EXPIRED'> => {
      if (!onCheckRef.current || checkingPassive) return 'PROCEED';
      checkingPassive = true;
      lastPassiveCheckAt = Date.now();
      try {
        const serverRemMs = await onCheckRef.current();
        if (serverRemMs === null) {
          return 'EXPIRED';
        }
        if (serverRemMs > warningMs + 15_000) {
          const syncedActivityAt = Date.now() - Math.max(0, timeoutMs - serverRemMs);
          if (syncedActivityAt > lastActivityAt) {
            lastActivityAt = syncedActivityAt;
            writeSharedActivity(syncedActivityAt);
          }
          setWarningSecondsRemaining(null);
          return 'ACTIVE_ELSEWHERE';
        }
        return 'PROCEED';
      } catch {
        return 'PROCEED';
      } finally {
        checkingPassive = false;
      }
    };

    const evaluateIdle = async () => {
      if (loggedOut) return;
      const latest = readSharedActivity();
      if (latest > lastActivityAt) lastActivityAt = latest;

      const remainingMs = timeoutMs - (Date.now() - lastActivityAt);

      if (remainingMs <= 0) {
        if (onCheckRef.current) {
          const verdict = await syncFromPassiveServer();
          if (verdict === 'ACTIVE_ELSEWHERE') return;
        }
        triggerTimeout();
        return;
      }

      if (remainingMs <= warningMs) {
        if (onCheckRef.current && Date.now() - lastPassiveCheckAt >= 20_000) {
          const verdict = await syncFromPassiveServer();
          if (verdict === 'EXPIRED') {
            triggerTimeout();
            return;
          }
          if (verdict === 'ACTIVE_ELSEWHERE') return;
        }
        const secs = Math.max(1, Math.ceil((timeoutMs - (Date.now() - lastActivityAt)) / 1000));
        setWarningSecondsRemaining(secs);
      } else {
        setWarningSecondsRemaining((prev) => (prev !== null ? null : prev));
      }
    };

    const extendSession = (forceKeepAlive = false) => {
      if (loggedOut) return;
      const now = Date.now();
      if (!forceKeepAlive && now - lastActivityAt >= timeoutMs) {
        void evaluateIdle();
        return;
      }
      if (!forceKeepAlive && now - lastActivityAt < 10_000) return;

      lastActivityAt = now;
      writeSharedActivity(now);
      setWarningSecondsRemaining(null);

      if (
        onKeepAliveRef.current &&
        (forceKeepAlive || now - lastKeepAliveAt >= KEEPALIVE_INTERVAL_MS)
      ) {
        lastKeepAliveAt = now;
        void Promise.resolve(onKeepAliveRef.current()).then((ok) => {
          if (ok === false) {
            triggerTimeout();
          }
        });
      }
    };

    staySignedInFnRef.current = () => extendSession(true);

    const markActive = () => extendSession(false);
    const onVisibilityOrFocus = () => {
      void evaluateIdle();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === LAST_ACTIVITY_STORAGE_KEY && e.newValue) {
        const ts = Number(e.newValue);
        if (Number.isFinite(ts) && ts > lastActivityAt) {
          lastActivityAt = ts;
          if (timeoutMs - (Date.now() - lastActivityAt) > warningMs) {
            setWarningSecondsRemaining(null);
          }
        }
      }
    };

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
      'pointerdown',
    ];
    for (const ev of events) {
      window.addEventListener(ev, markActive, { passive: true });
    }
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    window.addEventListener('focus', onVisibilityOrFocus);
    window.addEventListener('storage', onStorage);

    const timer = window.setInterval(() => {
      void evaluateIdle();
    }, 1000);

    return () => {
      window.clearInterval(timer);
      staySignedInFnRef.current = () => {};
      for (const ev of events) {
        window.removeEventListener(ev, markActive);
      }
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      window.removeEventListener('focus', onVisibilityOrFocus);
      window.removeEventListener('storage', onStorage);
    };
  }, [enabled, timeoutMs, warningMs]);

  const staySignedIn = useCallback(() => {
    staySignedInFnRef.current();
  }, []);

  return { warningSecondsRemaining, staySignedIn };
}
