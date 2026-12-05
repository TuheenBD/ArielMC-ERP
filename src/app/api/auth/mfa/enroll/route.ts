import { NextRequest, NextResponse } from 'next/server';
import {
  ACCESS_COOKIE,
  requireApiAuth,
  enrollMfaFactor,
} from '@/lib/serverAuth';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(request, 'erp');
  if (!auth.ok) return auth.response;

  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value || '';
  const body = await request.json().catch(() => ({}));
  const result = await enrollMfaFactor(accessToken, String(body?.friendlyName || 'ArielMC ERP Authenticator'));

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }
  return NextResponse.json(result);
}
