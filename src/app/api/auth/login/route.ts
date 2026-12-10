import { NextRequest, NextResponse } from 'next/server';
import {
  loginWithPassword,
  getSuperAdminEmails,
  setAuthCookies,
  setMfaPendingCookie,
  clearAuthCookies,
} from '@/lib/serverAuth';
import {
  loginWithNeonCredential,
  setNeonBetterAuthCookie,
} from '@/lib/neonPasswordAuth';
import {
  signOperatorSessionToken,
  setOperatorSessionCookie,
} from '@/lib/edgeSession';
import {
  resolveCoreOperator,
  coreOperatorToEnterpriseUser,
  verifyCoreOperatorPassword,
  recordPortalAuditEvent,
} from '@/lib/operatorRoster';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const rawIdentifier = String(body?.email || body?.identifier || '').trim();
    const password = String(body?.password || '');

    if (!rawIdentifier || !password) {
      return NextResponse.json(
        { ok: false, status: 'INVALID_INPUT', error: 'Operator ID/Email and password are required.' },
        { status: 400 }
      );
    }

    const coreOp = resolveCoreOperator(rawIdentifier);
    const emailForNeon = coreOp ? coreOp.email : rawIdentifier;

    // 0. Unified Neon Better Auth (@arielmc.com) verification first
    const neonRes = await loginWithNeonCredential(
      emailForNeon,
      password,
      'erp',
      getSuperAdminEmails(),
      request
    );
    if (neonRes.handled) {
      if (neonRes.ok) {
        const res = NextResponse.json({
          ok: true,
          mfaRequired: false,
          user: neonRes.user,
        });
        clearAuthCookies(res);
        setNeonBetterAuthCookie(res, neonRes.signedCookieValue);
        await recordPortalAuditEvent(request, {
          app: 'erp',
          operator: neonRes.user,
          action: 'login',
          target: 'ArielMC ERP',
        });
        return res;
      }
      if (neonRes.status !== 'INVALID_CREDENTIALS') {
        const res = NextResponse.json(
          { ok: false, status: neonRes.status, error: neonRes.error },
          { status: 403 }
        );
        clearAuthCookies(res);
        return res;
      }
      // Fall through only if legacy password matches CORE_OPERATORS / Supabase
    }

    const emailForSupabase = coreOp ? coreOp.email : rawIdentifier;

    // 1. Try Supabase Auth + enterprise_profiles first (supports 2FA TOTP & approved dynamic users)
    const result = await loginWithPassword(emailForSupabase, password, 'erp');
    if (result.ok) {
      if (result.mfaRequired) {
        const res = NextResponse.json({
          ok: true,
          mfaRequired: true,
          factorId: result.factorId,
        });
        clearAuthCookies(res);
        setMfaPendingCookie(res, result.pendingToken);
        return res;
      }

      const res = NextResponse.json({
        ok: true,
        mfaRequired: false,
        user: result.user,
      });
      setAuthCookies(res, result.tokens);
      await recordPortalAuditEvent(request, {
        app: 'erp',
        operator: result.user,
        action: 'login',
        target: 'ArielMC ERP',
      });
      return res;
    }

    // 2. Unified @arielmc.com Operator Roster verification (salted scrypt / Redis / env)
    if (coreOp && (await verifyCoreOperatorPassword(coreOp, password))) {
      const user = coreOperatorToEnterpriseUser(coreOp);
      const token = await signOperatorSessionToken({
        sub: user.id,
        email: user.email,
        fullName: user.fullName,
        designation: user.designation,
        department: user.department,
        role: user.role,
        allowedApps: user.allowedApps,
        entityAccess: user.entityAccess,
      });

      const res = NextResponse.json({
        ok: true,
        mfaRequired: false,
        user,
      });
      clearAuthCookies(res);
      setOperatorSessionCookie(res, token);
      await recordPortalAuditEvent(request, {
        app: 'erp',
        operator: user,
        action: 'login',
        target: 'ArielMC ERP',
      });
      return res;
    }

    await recordPortalAuditEvent(request, {
      app: 'erp',
      operator: null,
      action: 'login_failed',
      target: 'ArielMC ERP',
      attemptedId: rawIdentifier,
    });

    const errStatus = result.status === 'PENDING_APPROVAL' ? 403 : 401;
    const errMsg =
      result.status === 'NOT_CONFIGURED'
        ? 'Invalid Operator ID/Email or Password.'
        : result.error;

    const res = NextResponse.json(
      { ok: false, status: result.status, error: errMsg },
      { status: errStatus }
    );
    clearAuthCookies(res);
    return res;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid login request.' }, { status: 400 });
  }
}
