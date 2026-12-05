'use client';

import React, { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthWelcomeModal } from '@/components/auth/AuthWelcomeModal';

function ErpLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next');

  return (
    <div className="min-h-screen w-screen bg-[#091510]">
      <AuthWelcomeModal
        isOpen={true}
        forceLock={true}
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
