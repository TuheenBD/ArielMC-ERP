import { NextRequest, NextResponse } from 'next/server';
import {
  verifySessionFromRequest,
  setAuthCookies,
  clearAuthCookies,
} from '@/lib/serverAuth';
import {
  OPERATOR_SESSION_COOKIE,
  setOperatorSessionCookie,
  signOperatorSessionToken,
} from '@/lib/edgeSession';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const check = await verifySessionFromRequest(request, 'erp');
  if (!check.authenticated) {
    const res = NextResponse.json(
      {
        ok: false,
        authenticated: false,
        status: check.status,
        error: check.message,
      },
      { status: 200 }
    );
    if (check.status === 'UNAUTHENTICATED') {
      clearAuthCookies(res);
    }
    return res;
  }

  const res = NextResponse.json({
    ok: true,
    authenticated: true,
    status: check.status,
    user: check.user,
  });
  if (check.refreshedTokens) {
    setAuthCookies(res, check.refreshedTokens);
  }
  if (
    request.nextUrl.searchParams.get('touch') === '1' &&
    request.cookies.get(OPERATOR_SESSION_COOKIE)?.value
  ) {
    const token = await signOperatorSessionToken({
      sub: check.user.id,
      email: check.user.email,
      fullName: check.user.fullName,
      designation: check.user.designation,
      department: check.user.department,
      role: check.user.role,
      allowedApps: check.user.allowedApps,
      entityAccess: check.user.entityAccess,
    });
    setOperatorSessionCookie(res, token);
  }
  return res;
}
