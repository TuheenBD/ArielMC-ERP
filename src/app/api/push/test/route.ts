import { NextRequest, NextResponse } from 'next/server';
import { verifySessionFromRequest } from '@/lib/serverAuth';
import { sendPushToUserEmail } from '@/lib/web-push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const session = await verifySessionFromRequest(request, 'erp');
  if (!session.authenticated) {
    return NextResponse.json({ ok: false, error: 'Authentication required.' }, { status: 401 });
  }

  try {
    const summary = await sendPushToUserEmail(session.user.email, 'erp', {
      title: 'ArielMC™ ERP · Alerts Active',
      body: 'Native iOS & Android ERP order and margin push alerts are connected.',
      url: '/',
      tag: 'arielmc-erp-test',
    });
    return NextResponse.json(
      { ok: true, ...summary },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to send test push notification.',
      },
      { status: 500 }
    );
  }
}
