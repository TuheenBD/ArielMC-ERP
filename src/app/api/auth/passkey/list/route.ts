import { NextRequest, NextResponse } from 'next/server';
import { verifySessionFromRequest } from '@/lib/serverAuth';
import {
  isPasskeyStorageConfigured,
  listUserPasskeys,
  redactPasskey,
  webauthnContextFromRequest,
} from '@/lib/passkeys';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const session = await verifySessionFromRequest(request, 'erp');
  if (!session.authenticated) {
    return NextResponse.json({ ok: false, error: 'Authentication required.' }, { status: 401 });
  }
  if (!isPasskeyStorageConfigured()) {
    return NextResponse.json({ ok: true, passkeys: [] }, { headers: { 'Cache-Control': 'no-store' } });
  }
  const { rpId } = webauthnContextFromRequest(request);
  const items = await listUserPasskeys(session.user.id, rpId);
  return NextResponse.json(
    { ok: true, passkeys: items.map(redactPasskey) },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
