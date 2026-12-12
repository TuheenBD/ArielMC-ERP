import { NextRequest, NextResponse } from 'next/server';
import { neon } from '@neondatabase/serverless';
import {
  clearAuthCookies,
  setAuthCookies,
  verifySessionFromRequest,
} from '@/lib/serverAuth';
import {
  extractBetterAuthRawCookie,
  verifySignedBetterAuthCookie,
} from '@/lib/neonSso';
import {
  OPERATOR_SESSION_COOKIE,
  OPERATOR_SESSION_TTL_SECONDS,
  setOperatorSessionCookie,
  signOperatorSessionToken,
} from '@/lib/edgeSession';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const check = await verifySessionFromRequest(request, 'erp');
  if (!check.authenticated) {
    const res = NextResponse.json(
      { ok: false, error: check.message || 'Session expired or missing.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
    clearAuthCookies(res);
    return res;
  }

  let sessionRemainingSeconds = check.sessionRemainingSeconds ?? OPERATOR_SESSION_TTL_SECONDS;
  let newOpToken: string | null = null;

  const rawBetterAuth = extractBetterAuthRawCookie(request);
  const authDbUrl = (process.env.AUTH_DATABASE_URL || '').trim();
  const betterSecret = (process.env.BETTER_AUTH_SECRET || '').trim();
  if (rawBetterAuth && authDbUrl && betterSecret) {
    const plainToken = await verifySignedBetterAuthCookie(rawBetterAuth, betterSecret);
    if (plainToken) {
      try {
        const sql = neon(authDbUrl, { fetchOptions: { cache: 'no-store' } });
        await sql`
          UPDATE "session"
          SET "expiresAt" = NOW() + interval '15 minutes',
              "updatedAt" = NOW()
          WHERE token = ${plainToken}
        `;
        sessionRemainingSeconds = OPERATOR_SESSION_TTL_SECONDS;
      } catch (err) {
        console.warn('[ERP refresh] Neon session slide failed:', err);
      }
    }
  }

  if (request.cookies.get(OPERATOR_SESSION_COOKIE)?.value) {
    newOpToken = await signOperatorSessionToken({
      sub: check.user.id,
      email: check.user.email,
      fullName: check.user.fullName,
      designation: check.user.designation,
      department: check.user.department,
      role: check.user.role,
      allowedApps: check.user.allowedApps,
      entityAccess: check.user.entityAccess,
    });
    sessionRemainingSeconds = OPERATOR_SESSION_TTL_SECONDS;
  }

  const res = NextResponse.json(
    {
      ok: true,
      expiresAt: Date.now() + sessionRemainingSeconds * 1000,
      sessionRemainingSeconds,
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );

  if (check.refreshedTokens) {
    setAuthCookies(res, check.refreshedTokens);
  }
  if (newOpToken) {
    setOperatorSessionCookie(res, newOpToken);
  }

  return res;
}
