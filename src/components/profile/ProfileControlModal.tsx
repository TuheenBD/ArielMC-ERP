'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  User,
  ShieldCheck,
  Key,
  Users,
  Smartphone,
  QrCode,
  Trash2,
  LogOut,
  X,
  AlertTriangle,
  CheckCircle2,
  Camera,
  Upload,
  Clock,
  RefreshCw,
  Fingerprint,
} from 'lucide-react';
import { UserProfile, UserRole, UserDepartment } from '@/types/auth';
import { EntityCode } from '@/types/erp';
import {
  detectDevicePasskeyLabel,
  isPlatformAuthenticatorAvailable,
  startPasskeyRegistration,
  type ServerRegistrationOptions,
} from '@/lib/webauthn-client';
import type { RedactedPasskey } from '@/lib/passkeys';
import { PushNotificationManager } from '@/components/PushNotificationManager';

interface ProfileControlModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  onUpdateCurrentUser: (updated: UserProfile) => void;
  allUsers?: UserProfile[];
  onUpdateUserList?: (users: UserProfile[]) => void;
  onSignOut: () => void;
  focusSection?: 'notifications' | null;
}

type ProfileTab = 'EDIT_PROFILE' | 'TWO_FACTOR' | 'USER_MANAGEMENT';

interface ServerManagedUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  designation: string;
  department: string;
  role: string;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  allowedApps: string[];
  requestedApp?: string;
  createdAt?: string;
}

export const ProfileControlModal: React.FC<ProfileControlModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onUpdateCurrentUser,
  onSignOut,
  focusSection = null,
}) => {
  const isSuperAdmin = currentUser.role === 'SUPER_ADMIN';
  const [activeTab, setActiveTab] = useState<ProfileTab>(
    focusSection === 'notifications'
      ? 'TWO_FACTOR'
      : isSuperAdmin
        ? 'USER_MANAGEMENT'
        : 'EDIT_PROFILE'
  );

  useEffect(() => {
    if (isOpen && focusSection === 'notifications') {
      setActiveTab('TWO_FACTOR');
      const timer = window.setTimeout(() => {
        document.getElementById('notifications')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 100);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen, focusSection]);

  // Edit Profile State
  const [name, setName] = useState(currentUser.name);
  const [phone, setPhone] = useState(currentUser.phone);
  const [designation, setDesignation] = useState(currentUser.designation);
  const [department, setDepartment] = useState<UserDepartment>(currentUser.department);
  const [primaryEntity, setPrimaryEntity] = useState<EntityCode>(currentUser.primaryEntity);
  const [signatureText, setSignatureText] = useState(currentUser.signatureText || '');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(currentUser.avatarUrl);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState<string | null>(null);

  // Real Supabase MFA Enrollment State
  const [mfaQr, setMfaQr] = useState<string | null>(null);
  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaMsg, setMfaMsg] = useState<string | null>(null);
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [mfaLoading, setMfaLoading] = useState(false);

  // WebAuthn Biometric Passkey Enrollment State
  const [passkeys, setPasskeys] = useState<RedactedPasskey[]>([]);
  const [passkeySupported, setPasskeySupported] = useState(false);
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [passkeyMsg, setPasskeyMsg] = useState<string | null>(null);
  const [passkeyError, setPasskeyError] = useState<string | null>(null);

  // Super Admin Approval Console State
  const [managedUsers, setManagedUsers] = useState<ServerManagedUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminSuccess, setAdminSuccess] = useState<string | null>(null);
  const [roleDrafts, setRoleDrafts] = useState<Record<string, string>>({});

  const fetchManagedUsers = async () => {
    if (!isSuperAdmin) return;
    setLoadingUsers(true);
    setAdminError(null);
    try {
      const res = await fetch('/api/auth/admin/users', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.ok) {
        setManagedUsers(data.users || []);
      } else {
        setAdminError(data?.error || 'Could not load enterprise users.');
      }
    } catch {
      setAdminError('Failed to fetch user directory.');
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    if (isOpen && isSuperAdmin && activeTab === 'USER_MANAGEMENT') {
      fetchManagedUsers();
    }
  }, [isOpen, isSuperAdmin, activeTab]);

  const fetchPasskeys = async () => {
    const plat = await isPlatformAuthenticatorAvailable();
    setPasskeySupported(plat);
    try {
      const res = await fetch('/api/auth/passkey/list', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.ok && Array.isArray(data.passkeys)) {
        setPasskeys(data.passkeys);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === 'TWO_FACTOR') {
      void fetchPasskeys();
    }
  }, [isOpen, activeTab]);

  const handleEnrollPasskey = async () => {
    setPasskeyError(null);
    setPasskeyMsg(null);
    setPasskeyBusy(true);
    try {
      const optRes = await fetch('/api/auth/passkey/register/options', { method: 'POST' });
      const optData = (await optRes.json().catch(() => ({}))) as {
        ok?: boolean;
        options?: ServerRegistrationOptions;
        error?: string;
      };
      if (!optRes.ok || !optData.ok || !optData.options) {
        throw new Error(optData.error || 'Could not initialize passkey enrollment.');
      }
      const label = detectDevicePasskeyLabel();
      const credential = await startPasskeyRegistration(optData.options, label);
      const verRes = await fetch('/api/auth/passkey/register/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credential),
      });
      const verData = (await verRes.json().catch(() => ({}))) as {
        ok?: boolean;
        passkey?: RedactedPasskey;
        error?: string;
      };
      if (!verRes.ok || !verData.ok) {
        throw new Error(verData.error || 'Failed to verify biometric passkey.');
      }
      setPasskeyMsg(`Registered ${label} for 1-tap ERP unlock.`);
      await fetchPasskeys();
    } catch (err) {
      setPasskeyError(err instanceof Error ? err.message : 'Passkey registration cancelled.');
    } finally {
      setPasskeyBusy(false);
    }
  };

  const handleDeletePasskey = async (id: string) => {
    setPasskeyError(null);
    try {
      const res = await fetch(`/api/auth/passkey/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res.ok) {
        setPasskeys((prev) => prev.filter((k) => k.id !== id));
      }
    } catch {
      setPasskeyError('Unable to remove passkey right now.');
    }
  };

  if (!isOpen) return null;

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('Please select an image smaller than 5MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      setAvatarUrl(ev.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCurrentUser({
      ...currentUser,
      name,
      phone,
      designation,
      department,
      primaryEntity,
      signatureText,
      avatarUrl,
    });
    setProfileSuccessMsg('Display profile updated for this session.');
    setTimeout(() => setProfileSuccessMsg(null), 3000);
  };

  const handleStartMfaEnrollment = async () => {
    setMfaError(null);
    setMfaMsg(null);
    setMfaLoading(true);
    try {
      const res = await fetch('/api/auth/mfa/enroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ friendlyName: `ArielMC ERP (${currentUser.email})` }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setMfaError(data?.error || 'Could not initialize TOTP enrollment.');
        return;
      }
      setMfaFactorId(data.factorId);
      setMfaQr(data.qrCode);
      setMfaSecret(data.secret);
    } catch {
      setMfaError('Failed to start 2FA enrollment.');
    } finally {
      setMfaLoading(false);
    }
  };

  const handleConfirmMfaEnrollment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaFactorId) return;
    setMfaError(null);
    setMfaLoading(true);
    try {
      const res = await fetch('/api/auth/mfa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ factorId: mfaFactorId, code: mfaCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setMfaError(data?.error || 'Invalid 6-digit verification code.');
        return;
      }
      setMfaQr(null);
      setMfaSecret(null);
      setMfaFactorId(null);
      setMfaCode('');
      setMfaMsg('Two-Factor Authentication (TOTP) is now verified and enforced.');
      onUpdateCurrentUser({
        ...currentUser,
        twoFactorEnabled: true,
        twoFactorMethod: 'AUTHENTICATOR_APP',
      });
    } catch {
      setMfaError('Failed to verify 2FA token.');
    } finally {
      setMfaLoading(false);
    }
  };

  const handleAdminDecision = async (
    targetUserId: string,
    action: 'APPROVE' | 'REJECT' | 'SUSPEND' | 'DELETE'
  ) => {
    setAdminError(null);
    setAdminSuccess(null);
    const assignedRole = roleDrafts[targetUserId] || 'MEMBER';
    try {
      const res = await fetch('/api/auth/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          targetUserId,
          role: assignedRole,
          allowedApps: ['erp', 'crm', 'portal', 'saas'],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAdminError(data?.error || 'Action failed.');
        return;
      }
      setManagedUsers(data.users || []);
      setAdminSuccess(`User action (${action}) completed successfully.`);
      setTimeout(() => setAdminSuccess(null), 3500);
    } catch {
      setAdminError('Network error while executing Super Admin decision.');
    }
  };

  const pendingUsers = managedUsers.filter((u) => u.approvalStatus === 'PENDING');
  const otherUsers = managedUsers.filter((u) => u.approvalStatus !== 'PENDING');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div
        id="profile-control-modal"
        className="relative w-full max-w-4xl bg-[#12231B] border border-[#2C5240] rounded-2xl shadow-2xl overflow-hidden flex flex-col my-8 transition-all"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#2C5240] bg-gradient-to-r from-[#162B22] via-[#1F3A2E] to-[#162B22]">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-sm shadow-md ring-2 ring-[#C8A96A]/40 bg-[#C8A96A] text-[#1F3A2E] overflow-hidden shrink-0">
              {avatarUrl ? (
                <img src={avatarUrl} alt={name} className="w-full h-full object-cover" />
              ) : (
                currentUser.avatarInitials
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white font-heading tracking-wide">
                  {currentUser.name}
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold bg-[#C8A96A]/20 text-[#C8A96A] border border-[#C8A96A]/40">
                  {currentUser.role.replace(/_/g, ' ')}
                </span>
              </div>
              <p className="text-xs text-[#CFE0D5] mt-0.5">
                {currentUser.designation} &bull; {currentUser.email}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close profile modal"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-gray-400 hover:text-white rounded-lg hover:bg-black/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#2C5240] px-6 bg-[#0E1A14] overflow-x-auto text-xs font-semibold">
          {isSuperAdmin && (
            <button
              onClick={() => setActiveTab('USER_MANAGEMENT')}
              className={`py-3.5 px-4 border-b-2 transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                activeTab === 'USER_MANAGEMENT'
                  ? 'border-[#C8A96A] text-[#C8A96A] bg-[#162B22]/60'
                  : 'border-transparent text-gray-400 hover:text-white'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Super Admin Approval Console</span>
              {pendingUsers.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-500 text-black font-bold">
                  {pendingUsers.length}
                </span>
              )}
            </button>
          )}

          <button
            onClick={() => setActiveTab('EDIT_PROFILE')}
            className={`py-3.5 px-4 border-b-2 transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
              activeTab === 'EDIT_PROFILE'
                ? 'border-[#C8A96A] text-[#C8A96A] bg-[#162B22]/60'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Profile Details</span>
          </button>

          <button
            onClick={() => setActiveTab('TWO_FACTOR')}
            className={`py-3.5 px-4 border-b-2 transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
              activeTab === 'TWO_FACTOR'
                ? 'border-[#C8A96A] text-[#C8A96A] bg-[#162B22]/60'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>2FA Security</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto max-h-[62vh] space-y-6">
          {/* SUPER ADMIN APPROVAL CONSOLE */}
          {activeTab === 'USER_MANAGEMENT' && isSuperAdmin && (
            <div className="space-y-6">
              {adminError && (
                <div className="p-3 rounded-xl bg-red-950/60 border border-red-800 text-red-200 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400" />
                  <span>{adminError}</span>
                </div>
              )}
              {adminSuccess && (
                <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-800 text-emerald-200 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>{adminSuccess}</span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Pending Access Requests ({pendingUsers.length})
                  </h3>
                  <p className="text-xs text-[#CFE0D5]">
                    Only you (Super Admin) can approve new users and assign non-admin roles.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fetchManagedUsers}
                  className="px-3 py-1.5 rounded-lg bg-[#1F3A2E] text-white hover:bg-[#2C5240] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingUsers ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {pendingUsers.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#0F1E16] border border-[#2C5240] text-xs text-gray-400">
                  No pending access requests awaiting approval.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {pendingUsers.map((u) => (
                    <div
                      key={u.id}
                      className="p-4 rounded-xl bg-[#162B22] border border-amber-600/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-bold text-white flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-amber-400" />
                          <span>{u.fullName}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono">
                            PENDING
                          </span>
                        </div>
                        <div className="text-[11px] text-[#CFE0D5] mt-0.5">
                          {u.email} &bull; {u.designation || u.department} &bull; Requested: {u.requestedApp || 'erp'}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={roleDrafts[u.id] || 'MEMBER'}
                          onChange={(e) =>
                            setRoleDrafts((prev) => ({ ...prev, [u.id]: e.target.value }))
                          }
                          className="px-2 py-1.5 rounded-lg bg-[#0F1E16] border border-[#2C5240] text-white text-xs"
                        >
                          <option value="MEMBER">Member</option>
                          <option value="EXECUTIVE_SALES_MARKETING">Executive (Sales &amp; Marketing)</option>
                          <option value="DIRECTOR">Director</option>
                          <option value="SOURCING_DIRECTOR">Sourcing Director</option>
                          <option value="FINANCE_CONTROLLER">Finance Controller</option>
                          <option value="COMPLIANCE_AUDITOR">Compliance Auditor</option>
                          <option value="LOGISTICS_MANAGER">Logistics Manager</option>
                          <option value="VIEWER">Viewer</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleAdminDecision(u.id, 'APPROVE')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdminDecision(u.id, 'REJECT')}
                          className="px-3 py-1.5 rounded-lg bg-red-900/70 hover:bg-red-800 text-red-100 text-xs font-semibold cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <h3 className="text-sm font-bold text-white mb-2">
                  Enterprise Accounts ({otherUsers.length})
                </h3>
                <div className="rounded-xl border border-[#2C5240] overflow-hidden bg-[#0F1E16]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#162B22] text-[#C8A96A] border-b border-[#2C5240]">
                      <tr>
                        <th className="py-2.5 px-3">User</th>
                        <th className="py-2.5 px-3">Role</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2C5240]/60 text-[#CFE0D5]">
                      {otherUsers.map((u) => {
                        const isSelf = u.id === currentUser.id;
                        return (
                          <tr key={u.id}>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-white">{u.fullName}</div>
                              <div className="text-[10px] text-gray-400">{u.email}</div>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px]">{u.role}</td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  u.approvalStatus === 'APPROVED'
                                    ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-700'
                                    : 'bg-red-950/70 text-red-300 border border-red-700'
                                }`}
                              >
                                {u.approvalStatus}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right space-x-2">
                              {!isSelf && u.role !== 'SUPER_ADMIN' && (
                                <>
                                  {u.approvalStatus === 'APPROVED' ? (
                                    <button
                                      type="button"
                                      onClick={() => handleAdminDecision(u.id, 'SUSPEND')}
                                      className="px-2 py-1 rounded bg-amber-900/60 hover:bg-amber-800 text-amber-100 text-[10px] font-semibold cursor-pointer"
                                    >
                                      Suspend
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleAdminDecision(u.id, 'APPROVE')}
                                      className="px-2 py-1 rounded bg-emerald-800 hover:bg-emerald-700 text-white text-[10px] font-semibold cursor-pointer"
                                    >
                                      Re-Approve
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleAdminDecision(u.id, 'DELETE')}
                                    className="p-1 rounded text-red-400 hover:bg-red-950/60 cursor-pointer"
                                    title="Delete user"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 inline" />
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* PROFILE DETAILS */}
          {activeTab === 'EDIT_PROFILE' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {profileSuccessMsg && (
                <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-800 text-emerald-200 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>{profileSuccessMsg}</span>
                </div>
              )}

              <div className="p-4 rounded-xl bg-[#0F1E16] border border-[#2C5240] flex items-center gap-4">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/png, image/jpeg, image/webp"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C8A96A] text-[#1F3A2E] text-xs font-bold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Update Display Avatar</span>
                </button>
                <span className="text-xs text-[#CFE0D5]">Role: {currentUser.role}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#CFE0D5] mb-1">Full Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0F1E16] border border-[#2C5240] text-white text-base md:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#CFE0D5] mb-1">Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0F1E16] border border-[#2C5240] text-white text-base md:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#CFE0D5] mb-1">Designation</label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0F1E16] border border-[#2C5240] text-white text-base md:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#CFE0D5] mb-1">Primary Station</label>
                  <select
                    value={primaryEntity}
                    onChange={(e) => setPrimaryEntity(e.target.value as EntityCode)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0F1E16] border border-[#2C5240] text-white text-base md:text-sm"
                  >
                    <option value="ARIEL_BD">ArielMC BD</option>
                    <option value="ARIEL_UK">ArielMC UK</option>
                    <option value="ARIEL_US">ArielMC US</option>
                    <option value="ARIEL_EU">ArielMC EU</option>
                    <option value="ARIEL_AU">ArielMC AU</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#C8A96A] text-[#1F3A2E] font-bold text-xs cursor-pointer"
                >
                  Save Display Profile
                </button>
              </div>
            </form>
          )}

          {/* 2FA ENROLLMENT */}
          {activeTab === 'TWO_FACTOR' && (
            <div className="space-y-4">
              {mfaError && (
                <div className="p-3 rounded-xl bg-red-950/60 border border-red-800 text-red-200 text-xs">
                  {mfaError}
                </div>
              )}
              {mfaMsg && (
                <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-800 text-emerald-200 text-xs">
                  {mfaMsg}
                </div>
              )}

              <div className="p-4 rounded-xl bg-[#162B22] border border-[#2C5240] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Fingerprint className="w-4 h-4 text-[#C8A96A]" />
                      <span>Biometric Passkeys (Face ID / Touch ID)</span>
                    </h3>
                    <p className="text-xs text-[#CFE0D5] mt-1">
                      Enroll this device for 1-tap cold PWA and sign-in verification.
                    </p>
                  </div>
                  {passkeySupported && (
                    <button
                      type="button"
                      onClick={handleEnrollPasskey}
                      disabled={passkeyBusy}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#C8A96A] text-[#1F3A2E] font-bold text-xs cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {passkeyBusy ? 'Waiting for Biometric...' : 'Enroll Passkey'}
                    </button>
                  )}
                </div>
                {passkeyError && (
                  <div className="p-2.5 rounded-lg bg-red-950/60 border border-red-800 text-red-200 text-xs">
                    {passkeyError}
                  </div>
                )}
                {passkeyMsg && (
                  <div className="p-2.5 rounded-lg bg-emerald-950/60 border border-emerald-800 text-emerald-200 text-xs">
                    {passkeyMsg}
                  </div>
                )}
                {passkeys.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[#2C5240]">
                    {passkeys.map((pk) => (
                      <div
                        key={pk.id}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-[#0F1E16] border border-[#2C5240]/80 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">{pk.label}</div>
                          <div className="text-[11px] text-[#CFE0D5]">
                            Added {new Date(pk.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeletePasskey(pk.id)}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-red-300 hover:bg-red-950/60 cursor-pointer shrink-0"
                          title="Revoke passkey"
                          aria-label={`Remove ${pk.label}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <PushNotificationManager />

              <div className="p-5 rounded-xl bg-[#162B22] border border-[#2C5240] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-[#C8A96A]" />
                    <span>Authenticator App TOTP (Server-Verified)</span>
                  </h3>
                  <p className="text-xs text-[#CFE0D5] mt-1">
                    {currentUser.twoFactorEnabled
                      ? '2FA is active on your Supabase Auth account.'
                      : 'Enroll Google Authenticator or Apple Passwords for cryptographic 2FA.'}
                  </p>
                </div>
                {!mfaQr && (
                  <button
                    type="button"
                    onClick={handleStartMfaEnrollment}
                    disabled={mfaLoading}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#C8A96A] text-[#1F3A2E] font-bold text-xs cursor-pointer shrink-0"
                  >
                    {mfaLoading ? 'Preparing...' : 'Enroll / Add Authenticator'}
                  </button>
                )}
              </div>

              {mfaQr && (
                <form
                  onSubmit={handleConfirmMfaEnrollment}
                  className="p-5 rounded-xl bg-[#0F1E16] border border-[#2C5240] space-y-4"
                >
                  <div className="flex flex-col sm:flex-row items-center gap-6">
                    <div
                      className="w-40 h-40 bg-white p-2 rounded-xl flex items-center justify-center shrink-0"
                      dangerouslySetInnerHTML={{ __html: mfaQr }}
                    />
                    <div className="space-y-2 text-xs">
                      <h4 className="font-bold text-white flex items-center gap-1.5">
                        <QrCode className="w-4 h-4 text-[#C8A96A]" />
                        <span>Scan with Authenticator App</span>
                      </h4>
                      <p className="text-[#CFE0D5]">
                        Scan the QR code or enter secret: <code className="text-[#C8A96A] font-mono">{mfaSecret}</code>
                      </p>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={mfaCode}
                        onChange={(e) => setMfaCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                        placeholder="Enter 6-digit code"
                        className="w-48 px-3 py-2 rounded-xl bg-[#162B22] border border-[#2C5240] text-white font-mono text-center tracking-widest"
                      />
                      <div>
                        <button
                          type="submit"
                          disabled={mfaLoading || mfaCode.length < 6}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
                        >
                          Verify &amp; Activate 2FA
                        </button>
                      </div>
                    </div>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#162B22] border-t border-[#2C5240] flex items-center justify-between text-xs">
          <button
            onClick={() => {
              onClose();
              onSignOut();
            }}
            className="min-h-[44px] flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-950/60 text-red-200 hover:bg-red-900/60 border border-red-800/80 font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
          <button
            onClick={onClose}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-[#1F3A2E] text-white hover:bg-[#2C5240] border border-[#2C5240] font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
