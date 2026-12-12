'use client';

import React, { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthWelcomeModal } from '@/components/auth/AuthWelcomeModal';

function ErpLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next');
  const reason = searchParams.get('reason');

  return (
    <div className="min-h-screen w-screen bg-[var(--background)]">
      <AuthWelcomeModal
        isOpen={true}
        forceLock={true}
        timeoutReason={reason === 'timeout'}
        onLoginSuccess={() => {
          const target = nextPath && nextPath.startsWith('/') ? nextPath : '/';
          router.replace(target);
          router.refresh();
        }}
      />
    </div>
  );
}

export default function ErpLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen w-screen bg-[#091510]" />}>
      <ErpLoginContent />
    </Suspense>
  );
}
