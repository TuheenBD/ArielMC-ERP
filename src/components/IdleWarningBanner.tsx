'use client';

import { Clock, LogOut, ShieldCheck } from 'lucide-react';

const KNOWN_DISPLAY_NAMES: Record<string, string> = {
  tuheen: 'Tuheen',
  razib: 'Razib',
  taosiat: 'Taosiat',
  mahbub: 'Mahbub',
};

export function resolveOperatorShortName(
  email?: string | null,
  fullName?: string | null
): string | null {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const localPart = cleanEmail.includes('@') ? cleanEmail.split('@')[0] : '';
  if (localPart && KNOWN_DISPLAY_NAMES[localPart]) {
    return KNOWN_DISPLAY_NAMES[localPart];
  }
  if (localPart) {
    const token = localPart.split(/[._-]+/).find(Boolean);
    if (token) {
      return token.charAt(0).toUpperCase() + token.slice(1);
    }
  }
  const cleanName = String(fullName || '').trim();
  if (cleanName) {
    return cleanName.split(/\s+/)[0] || cleanName;
  }
  return null;
}

interface IdleWarningBannerProps {
  secondsRemaining: number | null;
  operatorEmail?: string | null;
  operatorName?: string | null;
  onStaySignedIn: () => void;
  onSignOutNow: () => void;
}

export function IdleWarningBanner({
  secondsRemaining,
  operatorEmail,
  operatorName,
  onStaySignedIn,
  onSignOutNow,
}: IdleWarningBannerProps) {
  if (secondsRemaining === null || secondsRemaining <= 0) return null;
  const displayName = resolveOperatorShortName(operatorEmail, operatorName);

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed bottom-[calc(env(safe-area-inset-bottom)+72px)] lg:bottom-6 left-3 right-3 sm:left-auto sm:right-6 z-[9999] sm:max-w-sm rounded-2xl border border-[#C8A96A]/60 bg-[#0F1E16]/95 p-4 text-slate-100 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
          <Clock className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="flex-1 space-y-2.5">
          <div>
            <p className="text-xs font-bold text-white">Inactivity Timeout Warning</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[#CFE0D5]">
              {displayName ? (
                <>
                  <span className="font-bold text-white">{displayName}</span>, logging out in{' '}
                </>
              ) : (
                'Logging out in '
              )}
              <span className="font-mono font-bold tabular-nums text-[#C8A96A]">{secondsRemaining}s</span>{' '}
              — Stay signed in?
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onStaySignedIn}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#C8A96A] px-3 py-2 text-xs font-bold text-[#1F3A2E] transition hover:bg-[#d6ba7f] cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Stay Signed In</span>
            </button>
            <button
              type="button"
              onClick={onSignOutNow}
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
