'use client';

import React from 'react';
import {
  ShieldCheck,
  Mail,
  Phone,
  Laptop,
  CheckCircle2,
} from 'lucide-react';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: {
    name: string;
    email: string;
    phone: string;
    designation: string;
    role: string;
    department: string;
    twoFactorEnabled: boolean;
    twoFactorMethod: string;
    avatarInitials: string;
    avatarColor: string;
    lastLogin: string;
  };
}

export default function UserProfileModal({
  isOpen,
  onClose,
  currentUser,
}: UserProfileModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#DDE3DD] overflow-hidden">
        {/* Header Bar */}
        <div className="p-4 bg-[#0A1A2F] text-white flex items-center justify-between border-b border-[#1B2D45]">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black shadow-xs font-mono"
              style={{ backgroundColor: currentUser.avatarColor, color: '#0A1A2F' }}
            >
              {currentUser.avatarInitials}
            </div>
            <div>
              <h3 className="font-extrabold text-sm tracking-tight leading-tight">
                Enterprise Executive Profile
              </h3>
              <div className="text-[10px] text-[#C9A86A] font-mono">
                ArielMC Server-Verified Session
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white text-xs font-bold px-2 py-1 rounded cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 text-xs font-sans bg-[#FAF9F5]">
          <div className="p-4 bg-white rounded-xl border border-[#DDE3DD] shadow-2xs space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-base font-extrabold text-[#1A1A1A]">{currentUser.name}</h4>
                <div className="text-xs font-semibold text-[#1F3A2E] mt-0.5">
                  {currentUser.designation}
                </div>
                <div className="text-[11px] text-[#6B7269] font-mono mt-0.5">
                  {currentUser.department} &bull; Role:{' '}
                  <strong className="text-[#1A1A1A]">{currentUser.role}</strong>
                </div>
              </div>

              <span className="px-2 py-1 rounded-full text-[10px] font-bold font-mono bg-emerald-50 text-emerald-800 border border-emerald-300 flex items-center gap-1 shrink-0">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span>APPROVED</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#DDE3DD] text-[11px] text-[#6B7269]">
              <div className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#1F3A2E]" />
                <span className="font-mono text-[#1A1A1A]">{currentUser.email}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#1F3A2E]" />
                <span className="font-mono text-[#1A1A1A]">{currentUser.phone || 'Not set'}</span>
              </div>
            </div>
          </div>

          <div className="p-3.5 bg-white rounded-xl border border-[#DDE3DD] shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#1A1A1A] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>Authentication Security</span>
              </span>
              <span className="text-[10px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                {currentUser.twoFactorEnabled ? 'MFA Active' : 'Server Session'}
              </span>
            </div>
            <div className="text-[11px] text-[#6B7269]">
              Method: <strong className="text-[#1A1A1A]">{currentUser.twoFactorMethod}</strong>
            </div>
          </div>

          <div className="p-3 bg-white rounded-xl border border-[#DDE3DD] shadow-2xs space-y-1.5">
            <span className="text-[10px] font-mono uppercase font-bold text-[#6B7269] block">
              Active Session
            </span>
            <div className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-1.5 text-[#1A1A1A] font-semibold">
                <Laptop className="w-3.5 h-3.5 text-[#1F3A2E]" />
                <span>HttpOnly Server-Verified Token</span>
              </div>
            </div>
            <div className="text-[10px] text-[#6B7269] font-mono">
              Authenticated At: {currentUser.lastLogin}
            </div>
          </div>
        </div>

        <div className="p-3 bg-white border-t border-[#DDE3DD] flex items-center justify-between text-xs">
          <div className="text-[10px] text-[#6B7269] font-mono">
            ArielMC Enterprise Staff Hub &bull; Zero-Trust Auth
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[#0A1A2F] hover:bg-[#1F3A2E] text-white rounded-lg text-xs font-bold transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
