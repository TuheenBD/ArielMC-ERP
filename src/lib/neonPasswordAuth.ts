import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import type { NextRequest, NextResponse } from 'next/server';
import type { AppId, ApprovalStatus, EnterpriseRole, EnterpriseUser } from './serverAuth';
import {
  BETTER_AUTH_COOKIE_DEV,
  BETTER_AUTH_COOKIE_PROD,
  isAllowedArielmcEmail,
} from './neonSso';

const ALL_HUB_APPS: AppId[] = ['portal', 'erp', 'crm', 'saas', 'datalab'];

export type NeonPasswordLoginResult =
  | {
      handled: false;
    }
  | {
      handled: true;
      ok: true;
      user: EnterpriseUser;
      signedCookieValue: string;
    }
  | {
      handled: true;
      ok: false;
      status: 'FORBIDDEN' | 'PENDING_APPROVAL' | 'REJECTED' | 'SUSPENDED' | 'INVALID_CREDENTIALS';
      error: string;
    };

function verifyBetterAuthScrypt(password: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve) => {
    const [salt, keyHex] = String(storedHash || '').split(':');
    if (!salt || !keyHex) {
      resolve(false);
      return;
    }
    const N = 16384;
    const r = 16;
    const p = 1;
    crypto.scrypt(
      String(password).normalize('NFKC'),
      salt,
      64,
      { N, r, p, maxmem: 128 * N * r * 2 },
      (err, derived) => {
        if (err || !derived) {
          resolve(false);
          return;
        }
        const actual = Buffer.from(derived.toString('hex'), 'utf8');
        const expected = Buffer.from(keyHex, 'utf8');
        resolve(actual.length === expected.length && crypto.timingSafeEqual(actual, expected));
      }
    );
  });
}

function signBetterAuthToken(sessionToken: string, secret: string): string {
  const sigB64 = crypto.createHmac('sha256', secret).update(sessionToken).digest('base64');
  return `${sessionToken}.${sigB64}`;
}

function parseJsonStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((v) => String(v).trim()).filter(Boolean);
  if (typeof raw !== 'string') return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
  } catch {
    return trimmed
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export async function loginWithNeonCredential(
  emailInput: string,
  password: string,
  appId: AppId,
  superAdminEmails: string[],
  request: NextRequest
): Promise<NeonPasswordLoginResult> {
  const email = String(emailInput || '').trim().toLowerCase();
  if (!isAllowedArielmcEmail(email)) {
    return { handled: false };
  }

  const authDbUrl = (process.env.AUTH_DATABASE_URL || '').trim();
  const secret = (process.env.BETTER_AUTH_SECRET || '').trim();
  if (!authDbUrl || !secret) {
    return { handled: false };
  }

  try {
    const sql = neon(authDbUrl, { fetchOptions: { cache: 'no-store' } });
    const rows = await sql`
      SELECT
        u.id AS user_id,
        u.email AS email,
        u.name AS name,
        u.phone AS phone,
        u.designation AS designation,
        u.department AS department,
        u.role AS role,
        u."approvalStatus" AS approval_status,
        u."allowedApps" AS allowed_apps,
        u."entityAccess" AS entity_access,
        u."twoFactorEnabled" AS two_factor_enabled,
        a.password AS account_password
      FROM "user" u
      INNER JOIN "account" a ON a."userId" = u.id AND a."providerId" = 'credential'
      WHERE LOWER(u.email) = LOWER(${email})
      LIMIT 1
    `;

    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row || !row.account_password) {
      return { handled: false };
    }

    const valid = await verifyBetterAuthScrypt(password, String(row.account_password));
    if (!valid) {
      return {
        handled: true,
        ok: false,
        status: 'INVALID_CREDENTIALS',
        error: 'Invalid @arielmc.com email or password.',
      };
    }

    const isSuper = superAdminEmails.includes(email);
    const approvalStatus = (
      isSuper ? 'APPROVED' : String(row.approval_status || 'PENDING')
    ) as ApprovalStatus;
    const role = (isSuper ? 'SUPER_ADMIN' : String(row.role || 'VIEWER')) as EnterpriseRole;
    const allowedApps: AppId[] = isSuper
      ? [...ALL_HUB_APPS]
      : parseJsonStringArray(row.allowed_apps)
          .map((a) => a.toLowerCase())
          .filter((a): a is AppId => ALL_HUB_APPS.includes(a as AppId));
    const entityAccess = parseJsonStringArray(row.entity_access);

    if (approvalStatus === 'PENDING') {
      return {
        handled: true,
        ok: false,
        status: 'PENDING_APPROVAL',
        error: 'Your account is pending Super Admin (tuheen@arielmc.com) approval.',
      };
    }
    if (approvalStatus === 'REJECTED' || approvalStatus === 'SUSPENDED') {
      return {
        handled: true,
        ok: false,
        status: approvalStatus,
        error: `Your account status is ${approvalStatus}. Contact Super Admin.`,
      };
    }
    if (role !== 'SUPER_ADMIN' && !allowedApps.includes(appId)) {
      return {
        handled: true,
        ok: false,
        status: 'FORBIDDEN',
        error: `Access to "${appId.toUpperCase()}" has not been granted for your account.`,
      };
    }

    const sessionId = crypto.randomUUID();
    const sessionToken = crypto.randomBytes(24).toString('base64url');
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const ua = String(request.headers.get('user-agent') || '').slice(0, 180);

    await sql`
      INSERT INTO "session" (id, token, "userId", "expiresAt", "createdAt", "updatedAt", "ipAddress", "userAgent")
      VALUES (
        ${sessionId},
        ${sessionToken},
        ${String(row.user_id)},
        NOW() + interval '15 minutes',
        NOW(),
        NOW(),
        ${ip},
        ${ua}
      )
    `;

    await sql`
      INSERT INTO public.hub_audit_log (app, actor_user_id, actor_email, actor_name, action, target, ip_address, user_agent)
      VALUES (
        ${appId},
        ${String(row.user_id)},
        ${email},
        ${String(row.name || email)},
        'login',
        ${appId.toUpperCase()},
        ${ip},
        ${ua}
      )
    `.catch(() => {});

    const user: EnterpriseUser = {
      id: String(row.user_id),
      email,
      fullName: String(row.name || email),
      phone: String(row.phone || ''),
      designation: String(row.designation || (isSuper ? 'Managing Director · Super Admin' : '')),
      department: String(row.department || 'GENERAL'),
      role,
      approvalStatus,
      allowedApps,
      entityAccess: entityAccess.length > 0 ? entityAccess : ['ARIEL_BD'],
      mfaEnabled: Boolean(row.two_factor_enabled),
    };

    return {
      handled: true,
      ok: true,
      user,
      signedCookieValue: signBetterAuthToken(sessionToken, secret),
    };
  } catch (err) {
    console.error('[neonPasswordAuth] login error:', err);
    return { handled: false };
  }
}

export function setNeonBetterAuthCookie(
  response: NextResponse,
  signedCookieValue: string
): void {
  const isProd = process.env.NODE_ENV === 'production';
  const cookieName = isProd ? BETTER_AUTH_COOKIE_PROD : BETTER_AUTH_COOKIE_DEV;
  response.cookies.set(cookieName, signedCookieValue, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    ...(isProd ? { domain: '.arielmc.com' } : {}),
    maxAge: 15 * 60,
  });
}
