'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import {
  Lock,
  Mail,
  Key,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Eye,
  EyeOff,
  X,
  Fingerprint,
  Clock,
} from 'lucide-react';
import { UserProfile, UserDepartment } from '@/types/auth';
import {
  isPlatformAuthenticatorAvailable,
  startPasskeyAuthentication,
  type ServerAuthenticationOptions,
} from '@/lib/webauthn-client';

interface AuthWelcomeModalProps {
  isOpen: boolean;
  onClose?: () => void;
  onLoginSuccess: (user: UserProfile) => void;
  allUsers?: UserProfile[];
  onRegisterUser?: (newUser: UserProfile) => void;
  forceLock?: boolean;
  timeoutReason?: boolean;
}

type AuthMode = 'LOGIN' | 'REGISTER' | 'TWO_FACTOR' | 'PENDING_APPROVAL';

function mapServerUserToProfile(u: any): UserProfile {
  const initials =
    String(u.fullName || u.email || 'AMC')
      .split(' ')
      .map((n: string) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 3) || 'AMC';

  return {
    id: u.id,
    name: u.fullName || u.email,
    email: u.email,
    phone: u.phone || '',
    designation: u.designation || (u.role === 'SUPER_ADMIN' ? 'Managing Director & Founder' : 'Authorized Personnel'),
    department: (u.department || 'GENERAL') as UserDepartment,
    role: u.role,
    approvalStatus: u.approvalStatus,
    allowedApps: u.allowedApps || [],
    entityAccess: u.entityAccess || ['ARIEL_BD'],
    primaryEntity: (u.entityAccess?.[0] || 'ARIEL_BD') as any,
    avatarInitials: initials,
    avatarColor: u.role === 'SUPER_ADMIN' ? '#C8A96A' : '#1F3A2E',
    signatureText: `${u.fullName || u.email}, ${u.designation || 'ArielMC'}`,
    twoFactorEnabled: Boolean(u.mfaEnabled),
    twoFactorMethod: u.mfaEnabled ? 'AUTHENTICATOR_APP' : 'NONE',
    status: u.approvalStatus === 'APPROVED' ? 'ACTIVE' : 'PENDING',
    lastLogin: new Date().toISOString(),
    createdDate: (u.createdAt || new Date().toISOString()).split('T')[0],
    activeSessions: [],
    securityLogs: [],
  };
}

export const AuthWelcomeModal: React.FC<AuthWelcomeModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  forceLock = false,
  timeoutReason = false,
}) => {
  const [mode, setMode] = useState<AuthMode>('LOGIN');

  // Login Form State (Zero hardcoded default credentials)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [passkeyEnrolled, setPasskeyEnrolled] = useState(false);
  const [isPasskeyBusy, setIsPasskeyBusy] = useState(false);
  const [hasTimeoutNotice, setHasTimeoutNotice] = useState(timeoutReason);

  React.useEffect(() => {
    if (timeoutReason) {
      setHasTimeoutNotice(true);
    } else if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('reason') === 'timeout') {
        setHasTimeoutNotice(true);
      }
    }
  }, [timeoutReason]);

  React.useEffect(() => {
    if (!isOpen) return;
    let active = true;
    (async () => {
      const supported = await isPlatformAuthenticatorAvailable();
      if (!active) return;
      setBiometricAvailable(supported);
      if (!supported) return;
      try {
        const cleanEmail = email.trim();
        const url = cleanEmail
          ? `/api/auth/passkey/status?email=${encodeURIComponent(cleanEmail)}`
          : '/api/auth/passkey/status';
        const res = await fetch(url, { cache: 'no-store' });
        const data = (await res.json().catch(() => ({}))) as { enrolled?: boolean };
        if (active) setPasskeyEnrolled(Boolean(data.enrolled));
      } catch {
        if (active) setPasskeyEnrolled(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isOpen, email]);

  // 2FA State
  const [factorId, setFactorId] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');

  // Register Request Form State (No role selector: Super Admin assigns roles upon approval)
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regDesignation, setRegDesignation] = useState('');
  const [regDepartment, setRegDepartment] = useState<UserDepartment>('SOURCING_MERCHANDISING');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setIsLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        if (data?.status === 'PENDING_APPROVAL') {
          setStatusMessage(
            data.error ||
              'Your account is waiting for Super Admin Approval (Syed Akramul Hassan).'
          );
          setMode('PENDING_APPROVAL');
          return;
        }
        setErrorMessage(data?.error || 'Authentication failed.');
        return;
      }

      if (data.mfaRequired && data.factorId) {
        setFactorId(data.factorId);
        setTwoFactorCode('');
        setMode('TWO_FACTOR');
        return;
      }

      if (data.user) {
        setPassword('');
        onLoginSuccess(mapServerUserToProfile(data.user));
        if (onClose) onClose();
      }
    } catch {
      setErrorMessage('Unable to reach authentication server. Access remains locked.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTwoFactorVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const res = await fetch('/api/auth/mfa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ factorId, code: twoFactorCode.trim() }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok || !data.user) {
        setErrorMessage(data?.error || 'Invalid 6-digit Authenticator verification code.');
        return;
      }

      setPassword('');
      setTwoFactorCode('');
      onLoginSuccess(mapServerUserToProfile(data.user));
      if (onClose) onClose();
    } catch {
      setErrorMessage('2FA verification failed due to a network error.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!regName.trim() || !regEmail.trim() || !regPassword) {
      setErrorMessage('Please fill in all required corporate fields.');
      return;
    }

    if (!/^[^@\s]+@arielmc\.com$/i.test(regEmail.trim())) {
      setErrorMessage('Only @arielmc.com corporate emails are allowed across ArielMC Enterprise Hub.');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter.');
      return;
    }

    if (regPassword.length < 10) {
      setErrorMessage('Password must be at least 10 characters long.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: regName.trim(),
          email: regEmail.trim(),
          phone: regPhone.trim(),
          designation: regDesignation.trim(),
          department: regDepartment,
          password: regPassword,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        setErrorMessage(data?.error || 'Registration request failed.');
        return;
      }

      setRegPassword('');
      setRegConfirmPassword('');
      setStatusMessage(
        data.message ||
          'Request submitted. Access remains locked until approved by Super Admin (Syed Akramul Hassan).'
      );
      setMode('PENDING_APPROVAL');
    } catch {
      setErrorMessage('Unable to reach server. Registration could not be submitted.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasskeySignIn = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsPasskeyBusy(true);
    try {
      const optRes = await fetch('/api/auth/passkey/login/options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const optData = (await optRes.json().catch(() => ({}))) as {
        ok?: boolean;
        options?: ServerAuthenticationOptions;
        error?: string;
      };
      if (!optRes.ok || !optData.ok || !optData.options) {
        setErrorMessage(optData.error || 'Could not initialize Face ID / Touch ID sign-in.');
        return;
      }
      const assertion = await startPasskeyAuthentication(optData.options);
      const verRes = await fetch('/api/auth/passkey/login/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(assertion),
      });
      const verData = await verRes.json().catch(() => ({}));
      if (!verRes.ok || !verData.ok || !verData.user) {
        setErrorMessage(verData?.error || 'Passkey sign-in failed.');
        return;
      }
      setPassword('');
      onLoginSuccess(mapServerUserToProfile(verData.user));
      if (onClose) onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Face ID / Touch ID verification cancelled.');
    } finally {
      setIsPasskeyBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#FAF9F5]/95 dark:bg-black/90 backdrop-blur-md p-3 sm:p-4 overflow-y-auto"
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
      }}
    >
      <div
        id="auth-welcome-modal"
        className="relative w-full max-w-xl bg-white dark:bg-[#12231B] border border-[#DDE3DD] dark:border-[#2C5240] rounded-2xl shadow-2xl overflow-hidden flex flex-col my-auto transition-all"
      >
        {/* Modal Header */}
        <div className="relative px-5 sm:px-6 py-5 sm:py-6 border-b border-[#2C5240] bg-gradient-to-r from-[#162B22] via-[#1F3A2E] to-[#162B22] text-center">
          {onClose && !forceLock && (
            <button
              type="button"
              onClick={onClose}
              style={{ position: 'absolute', top: '0.75rem', right: '0.75rem' }}
              className="absolute top-3 right-3 min-w-[44px] min-h-[44px] flex items-center justify-center text-white/85 hover:text-white rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 transition-all shadow-sm cursor-pointer"
              title="Close"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          )}

          <div className="w-14 h-14 sm:w-16 sm:h-16 mx-auto mb-3 rounded-2xl bg-white p-1.5 flex items-center justify-center shadow-xl ring-4 ring-[#C8A96A]/30 border border-[#C8A96A]">
            <Image
              src="/icons/erp-192.png"
              alt="ArielMC Official Logo"
              width={56}
              height={56}
              className="w-full h-full object-contain rounded-xl"
              priority
            />
          </div>

          <h2 className="text-lg sm:text-xl font-bold text-white font-heading tracking-wide flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 leading-snug">
            <span className="font-bold text-[#93C5FD] inline-flex items-baseline">
              ArielMC<sup className="text-[0.65em] font-bold text-[#93C5FD] -top-0.5 ml-[1px]">™</sup>
            </span>
            <span>Enterprise Resource Planning System</span>
          </h2>
          <p className="text-xs text-[#CFE0D5] mt-1.5 font-medium">
            © Ariel Marketing &amp; Communications Limited | Restricted Corporate Access
          </p>

          {/* Mode Tabs */}
          {mode !== 'TWO_FACTOR' && mode !== 'PENDING_APPROVAL' && (
            <div className="flex items-center justify-center gap-1.5 mt-4 max-w-xs mx-auto p-1 bg-black/40 rounded-xl border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode('LOGIN');
                  setErrorMessage(null);
                  setStatusMessage(null);
                }}
                className={`flex-1 min-h-[44px] px-3 py-2 rounded-lg font-semibold transition-all cursor-pointer ${
                  mode === 'LOGIN' ? 'bg-[#C8A96A] text-[#1F3A2E] shadow-sm' : 'text-gray-200 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('REGISTER');
                  setErrorMessage(null);
                  setStatusMessage(null);
                }}
                className={`flex-1 min-h-[44px] px-3 py-2 rounded-lg font-semibold transition-all cursor-pointer ${
                  mode === 'REGISTER' ? 'bg-[#C8A96A] text-[#1F3A2E] shadow-sm' : 'text-gray-200 hover:text-white'
                }`}
              >
                Request Access
              </button>
            </div>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto max-h-[70dvh]">
          {hasTimeoutNotice && (
            <div
              role="status"
              data-timeout-banner="1"
              className="mb-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700/70 text-amber-950 dark:text-amber-100 text-xs flex items-start gap-2.5"
            >
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                Signed out automatically after 15 minutes of inactivity. Please sign in again to continue.
              </span>
            </div>
          )}

          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 text-red-900 dark:text-red-200 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* 1. SIGN IN MODE */}
          {mode === 'LOGIN' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1F3A2E] dark:text-[#CFE0D5] mb-1.5">
                  Operator ID or @arielmc.com Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 dark:text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="username"
                    placeholder="name@arielmc.com"
                    className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0F1E16] border border-[#DDE3DD] dark:border-[#2C5240] text-[#1A1A1A] dark:text-white text-base md:text-sm focus:outline-none focus:border-[#C8A96A] transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F3A2E] dark:text-[#CFE0D5] mb-1.5">
                  Account Password
                </label>
                <div className="relative">
                  <Key className="w-4 h-4 text-slate-500 dark:text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="w-full min-h-[46px] pl-10 pr-12 py-2.5 rounded-xl bg-[#FAF9F5] dark:bg-[#0F1E16] border border-[#DDE3DD] dark:border-[#2C5240] text-[#1A1A1A] dark:text-white text-base md:text-sm focus:outline-none focus:border-[#C8A96A] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    style={{ position: 'absolute', right: '0.125rem', top: '50%', transform: 'translateY(-50%)' }}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 dark:text-gray-400 hover:text-[#1F3A2E] dark:hover:text-white cursor-pointer rounded-xl"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || isPasskeyBusy}
                className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-[#C8A96A] text-[#1F3A2E] hover:bg-[#d6ba7f] font-bold text-sm transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Verifying Server Credentials...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Sign In to ArielMC ERP</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {biometricAvailable && passkeyEnrolled && (
                <button
                  type="button"
                  onClick={handlePasskeySignIn}
                  disabled={isLoading || isPasskeyBusy}
                  className="w-full min-h-[48px] py-2.5 px-4 rounded-xl bg-white dark:bg-[#162B22] text-[#1F3A2E] dark:text-white hover:bg-[#F0F4F1] dark:hover:bg-[#1D362B] border border-[#C8A96A] font-bold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  <Fingerprint className="w-4 h-4 text-[#8A6D3B] dark:text-[#C8A96A]" />
                  <span>{isPasskeyBusy ? 'Verifying Biometrics...' : 'Sign In with Face ID / Touch ID'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const portalBase = (
                    process.env.NEXT_PUBLIC_PORTAL_URL || 'https://portal.arielmc.com'
                  ).replace(/\/+$/, '');
                  const currentHref =
                    typeof window !== 'undefined' ? window.location.href : 'https://erp.arielmc.com/';
                  const parsed = new URL(currentHref);
                  const nextUrl =
                    parsed.pathname === '/login'
                      ? `${parsed.origin}/`
                      : parsed.toString();
                  window.location.href = `${portalBase}/?next=${encodeURIComponent(nextUrl)}`;
                }}
                className="w-full min-h-[48px] py-2.5 px-4 rounded-xl bg-[#1F3A2E] text-white hover:bg-[#274839] border border-[#2C5240] font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#C8A96A] shrink-0" />
                <span>Continue with ArielMC Portal SSO (@arielmc.com)</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#C8A96A] shrink-0" />
              </button>

              <div className="pt-3 border-t border-[#DDE3DD] dark:border-[#2C5240]/80 text-center">
                <span className="text-xs text-slate-600 dark:text-gray-300 flex items-center justify-center gap-1.5 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span>Unified @arielmc.com SSO &bull; Super Admin Approval Required</span>
                </span>
              </div>
            </form>
          )}

          {/* 2. TWO-FACTOR AUTHENTICATION */}
          {mode === 'TWO_FACTOR' && (
            <form onSubmit={handleTwoFactorVerify} className="space-y-5">
              <div className="p-4 rounded-xl bg-[#162B22] border border-[#2C5240] text-center space-y-2">
                <div className="w-12 h-12 mx-auto rounded-full bg-[#C8A96A]/20 border border-[#C8A96A]/30 flex items-center justify-center text-[#C8A96A]">
                  <Fingerprint className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-white">Two-Factor Authentication (2FA)</h3>
                <p className="text-xs text-[#CFE0D5]">
                  Enter the 6-digit verification code from your Authenticator App.
                </p>
              </div>

              <div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                  required
                  autoFocus
                  placeholder="000000"
                  className="mx-auto block text-center font-mono py-2.5 rounded-xl bg-[#0F1E16] border border-[#2C5240] text-white focus:outline-none focus:border-[#C8A96A] w-48 tracking-[0.4em] text-lg"
                />
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMode('LOGIN');
                    setTwoFactorCode('');
                    setErrorMessage(null);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#1F3A2E] text-white hover:bg-[#2C5240] border border-[#2C5240] text-xs font-semibold cursor-pointer"
                >
                  Back to Sign In
                </button>
                <button
                  type="submit"
                  disabled={isLoading || twoFactorCode.length < 6}
                  className="flex-1 py-2.5 rounded-xl bg-[#C8A96A] text-[#1F3A2E] hover:bg-[#d6ba7f] disabled:opacity-50 text-xs font-bold shadow-md flex items-center justify-center gap-1 cursor-pointer"
                >
                  {isLoading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>Verify &amp; Unlock</span>
                </button>
              </div>
            </form>
          )}

          {/* 3. REQUEST ACCESS (STRICTLY PENDING SUPER ADMIN APPROVAL) */}
          {mode === 'REGISTER' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-700/60 text-amber-200 text-[11px]">
                All new access requests enter a <strong>Pending Queue</strong>. You cannot access ERP or assign Admin roles until <strong>Syed Akramul Hassan (Super Admin)</strong> approves your account.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1F3A2E] dark:text-[#CFE0D5] mb-1">Full Name *</label>
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    required
                    placeholder="e.g. Shakil Ahmed"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] dark:bg-[#0F1E16] border border-[#DDE3DD] dark:border-[#2C5240] text-[#1A1A1A] dark:text-white text-base md:text-sm focus:outline-none focus:border-[#C8A96A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F3A2E] dark:text-[#CFE0D5] mb-1">Corporate Email *</label>
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    required
                    placeholder="name@arielmc.com"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] dark:bg-[#0F1E16] border border-[#DDE3DD] dark:border-[#2C5240] text-[#1A1A1A] dark:text-white text-base md:text-sm focus:outline-none focus:border-[#C8A96A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1F3A2E] dark:text-[#CFE0D5] mb-1">Phone / WhatsApp</label>
                  <input
                    type="text"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+880 18..."
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] dark:bg-[#0F1E16] border border-[#DDE3DD] dark:border-[#2C5240] text-[#1A1A1A] dark:text-white text-base md:text-sm focus:outline-none focus:border-[#C8A96A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F3A2E] dark:text-[#CFE0D5] mb-1">Designation</label>
                  <input
                    type="text"
                    value={regDesignation}
                    onChange={(e) => setRegDesignation(e.target.value)}
                    placeholder="Merchandiser / QA"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] dark:bg-[#0F1E16] border border-[#DDE3DD] dark:border-[#2C5240] text-[#1A1A1A] dark:text-white text-base md:text-sm focus:outline-none focus:border-[#C8A96A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F3A2E] dark:text-[#CFE0D5] mb-1">Department</label>
                  <select
                    value={regDepartment}
                    onChange={(e) => setRegDepartment(e.target.value as UserDepartment)}
                    className="w-full min-h-[44px] px-2.5 py-2 rounded-xl bg-[#FAF9F5] dark:bg-[#0F1E16] border border-[#DDE3DD] dark:border-[#2C5240] text-[#1A1A1A] dark:text-white text-base md:text-sm focus:outline-none focus:border-[#C8A96A]"
                  >
                    <option value="SOURCING_MERCHANDISING">Merchandising</option>
                    <option value="FACTORY_COMPLIANCE">Compliance &amp; QA</option>
                    <option value="FINANCE_COMMERCIAL">Finance &amp; Tax</option>
                    <option value="LOGISTICS_FULFILLMENT">Logistics &amp; CFS</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1F3A2E] dark:text-[#CFE0D5] mb-1">Password (min 10 chars) *</label>
                  <input
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    required
                    minLength={10}
                    placeholder="Minimum 10 characters"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] dark:bg-[#0F1E16] border border-[#DDE3DD] dark:border-[#2C5240] text-[#1A1A1A] dark:text-white text-base md:text-sm focus:outline-none focus:border-[#C8A96A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1F3A2E] dark:text-[#CFE0D5] mb-1">Confirm Password *</label>
                  <input
                    type="password"
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    required
                    minLength={10}
                    placeholder="Re-enter password"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#FAF9F5] dark:bg-[#0F1E16] border border-[#DDE3DD] dark:border-[#2C5240] text-[#1A1A1A] dark:text-white text-base md:text-sm focus:outline-none focus:border-[#C8A96A]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full min-h-[48px] py-3 px-4 mt-2 rounded-xl bg-[#C8A96A] text-[#1F3A2E] hover:bg-[#d6ba7f] font-bold text-sm transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isLoading ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>Submit Request for Super Admin Approval</span>
              </button>
            </form>
          )}

          {/* 4. WAITING FOR SUPER ADMIN APPROVAL */}
          {mode === 'PENDING_APPROVAL' && (
            <div className="p-4 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                <Clock className="w-7 h-7" />
              </div>
              <h3 className="text-base font-bold text-white">Waiting for Super Admin Approval</h3>
              <p className="text-xs text-[#CFE0D5] leading-relaxed">
                {statusMessage ||
                  'Your account is in the pending approval queue of Syed Akramul Hassan (Super Admin). Access remains locked until approved.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setMode('LOGIN');
                  setErrorMessage(null);
                  setStatusMessage(null);
                }}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#C8A96A] text-[#1F3A2E] hover:bg-[#d6ba7f] font-bold text-xs cursor-pointer"
              >
                Return to Sign In
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
