'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Fingerprint, KeyRound, Lock, LogOut, ShieldCheck } from 'lucide-react';
import {
  isPlatformAuthenticatorAvailable,
  startPasskeyAuthentication,
  type ServerAuthenticationOptions,
} from '@/lib/webauthn-client';
import { buildTimeoutLoginUrl } from '@/lib/useIdleLogout';

export const APP_LOCK_STORAGE_KEY = 'arielmc_erp_locked_v1';
const LOCK_AT_STORAGE_KEY = 'arielmc_erp_lock_at_v1';
const GRACE_MS = 30_000;

interface AppLockGateProps {
  enabled: boolean;
  userEmail?: string | null;
  userName?: string | null;
  onUnlocked?: () => void;
  onSignOut: () => void | Promise<void>;
}

export function isStandalonePwaClient(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.self !== window.top) return false;
    const iosStandalone = Boolean(
      (window.navigator as Navigator & { standalone?: boolean }).standalone
    );
    const displayStandalone =
      typeof window.matchMedia === 'function' &&
      (window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches);
    return iosStandalone || displayStandalone;
  } catch {
    return false;
  }
}

function setDomLock(locked: boolean) {
  if (typeof document === 'undefined') return;
  try {
    if (locked) {
      document.documentElement.dataset.pwaLocked = '1';
      sessionStorage.setItem(APP_LOCK_STORAGE_KEY, '1');
    } else {
      delete document.documentElement.dataset.pwaLocked;
      sessionStorage.removeItem(APP_LOCK_STORAGE_KEY);
      sessionStorage.removeItem(LOCK_AT_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function AppLockGate({
  enabled,
  userEmail,
  userName,
  onUnlocked,
  onSignOut,
}: AppLockGateProps) {
  const [locked, setLocked] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnrolled, setBiometricEnrolled] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const checkCapabilities = useCallback(async () => {
    const plat = await isPlatformAuthenticatorAvailable();
    setBiometricAvailable(plat);
    if (!plat) {
      setBiometricEnrolled(false);
      return false;
    }
    try {
      const url = userEmail
        ? `/api/auth/passkey/status?email=${encodeURIComponent(userEmail)}`
        : '/api/auth/passkey/status';
      const res = await fetch(url, { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as { enrolled?: boolean };
      const enrolled = Boolean(data.enrolled);
      setBiometricEnrolled(enrolled);
      return enrolled;
    } catch {
      setBiometricEnrolled(false);
      return false;
    }
  }, [userEmail]);

  useEffect(() => {
    if (!enabled) {
      setLocked(false);
      setDomLock(false);
      return;
    }

    if (typeof document !== 'undefined' && document.documentElement.dataset.pwaLocked === '1') {
      setLocked(true);
      void checkCapabilities();
    }

    const onVisibility = () => {
      if (!isStandalonePwaClient()) return;
      if (document.visibilityState === 'hidden') {
        try {
          sessionStorage.setItem(LOCK_AT_STORAGE_KEY, String(Date.now() + GRACE_MS));
        } catch {
          // ignore
        }
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          setDomLock(true);
          setLocked(true);
        }, GRACE_MS);
        return;
      }

      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }

      let deadline = 0;
      let alreadyLocked = false;
      try {
        deadline = Number(sessionStorage.getItem(LOCK_AT_STORAGE_KEY) || '0');
        alreadyLocked =
          sessionStorage.getItem(APP_LOCK_STORAGE_KEY) === '1' ||
          document.documentElement.dataset.pwaLocked === '1';
      } catch {
        // ignore
      }

      if (alreadyLocked || (deadline > 0 && Date.now() >= deadline)) {
        setDomLock(true);
        setLocked(true);
        void checkCapabilities();
      } else {
        try {
          sessionStorage.removeItem(LOCK_AT_STORAGE_KEY);
        } catch {
          // ignore
        }
      }
    };

    const onPageHide = () => {
      if (!isStandalonePwaClient()) return;
      try {
        sessionStorage.setItem(LOCK_AT_STORAGE_KEY, String(Date.now() + GRACE_MS));
      } catch {
        // ignore
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [enabled, checkCapabilities]);

  const finishUnlock = async () => {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        cache: 'no-store',
        credentials: 'same-origin',
      });
      if (res.status === 401) {
        setDomLock(false);
        const dest = buildTimeoutLoginUrl(window.location.pathname, window.location.search);
        window.location.assign(dest);
        return;
      }
    } catch {
      // network offline falls back cleanly if credentials verified locally
    }
    setPassword('');
    setError(null);
    setDomLock(false);
    setLocked(false);
    onUnlocked?.();
  };

  const handleBiometricUnlock = async () => {
    setError(null);
    setBiometricBusy(true);
    try {
      const optRes = await fetch('/api/auth/passkey/login/options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail || '' }),
      });
      const optData = (await optRes.json().catch(() => ({}))) as {
        ok?: boolean;
        options?: ServerAuthenticationOptions;
        error?: string;
      };
      if (!optRes.ok || !optData.ok || !optData.options) {
        throw new Error(optData.error || 'Could not initiate Face ID / Touch ID verification.');
      }
      const assertion = await startPasskeyAuthentication(optData.options);
      const verRes = await fetch('/api/auth/passkey/login/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(assertion),
      });
      const verData = (await verRes.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!verRes.ok || !verData.ok) {
        throw new Error(verData.error || 'Passkey verification failed.');
      }
      await finishUnlock();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Biometric unlock failed.');
    } finally {
      setBiometricBusy(false);
    }
  };

  const handlePasswordUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userEmail || !password) return;
    setError(null);
    setPasswordBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userEmail, password }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Invalid corporate password.');
      }
      await finishUnlock();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unlock failed.');
    } finally {
      setPasswordBusy(false);
    }
  };

  if (!enabled || !locked) return null;

  return (
    <div
      data-app-lock-overlay="1"
      role="dialog"
      aria-modal="true"
      aria-label="ArielMC ERP Session Lock"
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#091510]/98 px-4 py-6 text-white backdrop-blur-lg"
      style={{
        paddingTop: 'max(1.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-[#2C5240] bg-[#12231B] p-6 shadow-2xl space-y-5">
        <div className="text-center space-y-2.5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-white p-2 flex items-center justify-center border border-[#C8A96A] shadow-lg">
            <Image
              src="/images/ArielMC_Emblem_Square.png"
              alt="ArielMC Official Logo"
              width={48}
              height={48}
              className="w-full h-full object-contain"
            />
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#C8A96A]/15 border border-[#C8A96A]/40 text-[11px] font-bold text-[#C8A96A]">
            <Lock className="w-3.5 h-3.5" />
            <span>ERP App Locked</span>
          </div>
          <h2 className="text-lg font-bold font-heading text-white">
            Unlock ArielMC™ ERP
          </h2>
          <p className="text-xs text-[#CFE0D5]">
            {userName ? `${userName} • ` : ''}
            {userEmail || 'Authorized Operator'}
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-800 bg-red-950/60 px-3.5 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}

        {biometricAvailable && biometricEnrolled && (
          <button
            type="button"
            onClick={handleBiometricUnlock}
            disabled={biometricBusy}
            className="w-full min-h-[48px] rounded-xl bg-[#C8A96A] text-[#1F3A2E] hover:bg-[#d6ba7f] font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
          >
            <Fingerprint className="w-5 h-5" />
            <span>{biometricBusy ? 'Verifying Biometrics...' : 'Unlock with Face ID / Touch ID'}</span>
          </button>
        )}

        <form onSubmit={handlePasswordUnlock} className="space-y-3">
          <label className="block text-xs font-semibold text-[#CFE0D5]">
            Corporate Password Verification
          </label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              placeholder="Enter @arielmc.com password"
              className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-[#0F1E16] border border-[#2C5240] text-white text-base md:text-sm focus:outline-none focus:border-[#C8A96A]"
            />
          </div>
          <button
            type="submit"
            disabled={passwordBusy || !password}
            className="w-full min-h-[46px] rounded-xl bg-[#1F3A2E] hover:bg-[#274839] border border-[#2C5240] text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
          >
            <ShieldCheck className="w-4 h-4 text-[#C8A96A]" />
            <span>{passwordBusy ? 'Unlocking ERP...' : 'Verify & Unlock Session'}</span>
          </button>
        </form>

        <div className="pt-2 border-t border-[#2C5240]/80 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setDomLock(false);
              setLocked(false);
              void onSignOut();
            }}
            className="min-h-[44px] w-full rounded-xl border border-red-800/70 bg-red-950/50 hover:bg-red-900/60 text-red-200 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
