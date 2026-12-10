'use client';

import { useEffect, useRef } from 'react';

export const IDLE_TIMEOUT_MS = 15 * 60 * 1000;
const KEEPALIVE_INTERVAL_MS = 2 * 60 * 1000;
const LAST_ACTIVITY_STORAGE_KEY = 'arielmc_idle_last_activity_v1';

interface UseIdleLogoutOptions {
  enabled: boolean;
  timeoutMs?: number;
  onTimeout: () => void | Promise<void>;
  onKeepAlive?: () => void | Promise<void>;
}

/**
 * Automatically logs out the session after 15 minutes of user inactivity
 * (keyboard, mouse, scroll, pointer, touch), synchronized across tabs.
 */
export function useIdleLogout({
  enabled,
  timeoutMs = IDLE_TIMEOUT_MS,
  onTimeout,
  onKeepAlive,
}: UseIdleLogoutOptions) {
  const onTimeoutRef = useRef(onTimeout);
  const onKeepAliveRef = useRef(onKeepAlive);
  onTimeoutRef.current = onTimeout;
  onKeepAliveRef.current = onKeepAlive;

  useEffect(() => {
    if (!enabled) return;

    let lastActivityAt = Date.now();
    let lastKeepAliveAt = Date.now();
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
      void onTimeoutRef.current();
    };

    const checkExpiration = () => {
      if (loggedOut) return;
      const latest = readSharedActivity();
      if (latest > lastActivityAt) lastActivityAt = latest;
      if (Date.now() - lastActivityAt >= timeoutMs) {
        triggerTimeout();
      }
    };

    const markActive = () => {
      if (loggedOut) return;
      const now = Date.now();
      if (now - lastActivityAt >= timeoutMs) {
        triggerTimeout();
        return;
      }
      if (now - lastActivityAt < 10_000) return;
      lastActivityAt = now;
      writeSharedActivity(now);

      if (onKeepAliveRef.current && now - lastKeepAliveAt >= KEEPALIVE_INTERVAL_MS) {
        lastKeepAliveAt = now;
        void onKeepAliveRef.current();
      }
    };

    const onVisibilityOrFocus = () => {
      checkExpiration();
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === LAST_ACTIVITY_STORAGE_KEY && e.newValue) {
        const ts = Number(e.newValue);
        if (Number.isFinite(ts) && ts > lastActivityAt) {
          lastActivityAt = ts;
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

    const timer = window.setInterval(checkExpiration, 15_000);

    return () => {
      window.clearInterval(timer);
      for (const ev of events) {
        window.removeEventListener(ev, markActive);
      }
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      window.removeEventListener('focus', onVisibilityOrFocus);
      window.removeEventListener('storage', onStorage);
    };
  }, [enabled, timeoutMs]);
}
