import { NextRequest, NextResponse } from 'next/server';
import {
  ACCESS_COOKIE,
  clearAuthCookies,
  logoutSession,
  verifySessionFromRequest,
} from '@/lib/serverAuth';
import { recordPortalAuditEvent } from '@/lib/operatorRoster';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const session = await verifySessionFromRequest(request, 'erp');
  const token = request.cookies.get(ACCESS_COOKIE)?.value;
  await logoutSession(token);
  if (session.authenticated) {
    await recordPortalAuditEvent(request, {
      app: 'erp',
      operator: session.user,
      action: 'logout',
      target: 'ArielMC ERP',
    });
  }
  const res = NextResponse.json({ ok: true });
  clearAuthCookies(res);
  return res;
}
