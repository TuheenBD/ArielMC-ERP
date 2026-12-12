import { NextRequest, NextResponse } from 'next/server';
import { verifySessionFromRequest } from '@/lib/serverAuth';
import { deleteUserPasskey } from '@/lib/passkeys';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await verifySessionFromRequest(request, 'erp');
  if (!session.authenticated) {
    return NextResponse.json({ ok: false, error: 'Authentication required.' }, { status: 401 });
  }
  const { id } = await context.params;
  const decodedId = decodeURIComponent(id || '');
  if (!decodedId) {
    return NextResponse.json({ ok: false, error: 'Missing passkey id.' }, { status: 400 });
  }
  const deleted = await deleteUserPasskey(decodedId, session.user.id);
  if (!deleted) {
    return NextResponse.json({ ok: false, error: 'Passkey not found.' }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
