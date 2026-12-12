import { NextRequest, NextResponse } from 'next/server';
import { verifySessionFromRequest } from '@/lib/serverAuth';
import { getVapidPublicKey, listUserPushSubscriptions } from '@/lib/web-push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const session = await verifySessionFromRequest(request, 'erp');
  if (!session.authenticated) {
    return NextResponse.json({ ok: false, error: 'Authentication required.' }, { status: 401 });
  }

  try {
    const [publicKey, subscriptions] = await Promise.all([
      getVapidPublicKey(),
      listUserPushSubscriptions(session.user.id, 'erp'),
    ]);
    return NextResponse.json(
      { ok: true, publicKey, subscriptions },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to load push status.',
      },
      { status: 500 }
    );
  }
}
