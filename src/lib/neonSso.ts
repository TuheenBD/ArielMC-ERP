import { neon } from '@neondatabase/serverless';
import { NextRequest, NextResponse } from 'next/server';
import type { AppId, ApprovalStatus, EnterpriseRole, EnterpriseUser } from './serverAuth';

export const BETTER_AUTH_COOKIE_DEV = 'better-auth.session_token';
export const BETTER_AUTH_COOKIE_PROD = '__Secure-better-auth.session_token';

const ALL_HUB_APPS: AppId[] = ['portal', 'erp', 'saas', 'crm', 'datalab'];

export type NeonSsoCheck =
  | { hasCookie: false }
  | {
      hasCookie: true;
      authenticated: true;
      status: 'APPROVED';
      user: EnterpriseUser;
      message: string;
      sessionRemainingSeconds: number;
    }
  | {
      hasCookie: true;
      authenticated: false;
      status: 'UNAUTHENTICATED' | 'PENDING_APPROVAL' | 'REJECTED' | 'SUSPENDED' | 'FORBIDDEN';
      message: string;
    };

export function isAllowedArielmcEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  return /^[^@\s]+@arielmc\.com$/i.test(email.trim());
}

export function getPortalBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_PORTAL_URL || 'https://portal.arielmc.com')
    .trim()
    .replace(/\/+$/, '');
}

function getAuthDatabaseUrl(): string {
  return (process.env.AUTH_DATABASE_URL || '').trim();
}

function getBetterAuthSecret(): string {
  return (process.env.BETTER_AUTH_SECRET || '').trim();
}

function parseJsonStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof raw !== 'string') return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed.map((v) => String(v).trim()).filter(Boolean);
    }
  } catch {
    return trimmed
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function parseAllowedApps(raw: unknown): AppId[] {
  return parseJsonStringArray(raw)
    .map((v) => v.toLowerCase())
    .filter((v): v is AppId => ALL_HUB_APPS.includes(v as AppId));
}

function decodeCookieValue(rawValue: string): string {
  if (!rawValue.includes('%')) return rawValue;
  try {
    return decodeURIComponent(rawValue);
  } catch {
    return rawValue;
  }
}

export async function verifySignedBetterAuthCookie(
  rawCookieValue: string,
  secret: string
): Promise<string | null> {
  if (!rawCookieValue || !secret) return null;
  const decoded = decodeCookieValue(rawCookieValue);
  const dotIdx = decoded.lastIndexOf('.');
  if (dotIdx < 1) return null;

  const sessionToken = decoded.slice(0, dotIdx);
  const base64Signature = decoded.slice(dotIdx + 1);
  if (base64Signature.length !== 44 || !base64Signature.endsWith('=')) {
    return null;
  }

  try {
    const binStr = atob(base64Signature);
    const sigBytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      sigBytes[i] = binStr.charCodeAt(i);
    }
    const enc = new TextEncoder();
    const key = await globalThis.crypto.subtle.importKey(
      'raw',
      enc.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const valid = await globalThis.crypto.subtle.verify(
      { name: 'HMAC', hash: 'SHA-256' },
      key,
      sigBytes,
      enc.encode(sessionToken)
    );
    return valid ? sessionToken : null;
  } catch {
    return null;
  }
}

export function extractBetterAuthRawCookie(request: NextRequest): string {
  return (
    request.cookies.get(BETTER_AUTH_COOKIE_PROD)?.value ||
    request.cookies.get(BETTER_AUTH_COOKIE_DEV)?.value ||
    ''
  );
}

export async function verifyNeonSsoFromRequest(
  request: NextRequest,
  appId: AppId,
  superAdminEmails: string[]
): Promise<NeonSsoCheck> {
  const rawCookie = extractBetterAuthRawCookie(request);
  const authDbUrl = getAuthDatabaseUrl();
  const secret = getBetterAuthSecret();

  if (!rawCookie || !authDbUrl || !secret) {
    return { hasCookie: false };
  }

  const sessionToken = await verifySignedBetterAuthCookie(rawCookie, secret);
  if (!sessionToken) {
    return { hasCookie: false };
  }

  try {
    const sql = neon(authDbUrl, { fetchOptions: { cache: 'no-store' } });
    const rows = await sql`
      SELECT
        s.id AS session_id,
        s."expiresAt" AS expires_at,
        s."updatedAt" AS updated_at,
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
        u."requestedApp" AS requested_app,
        u."approvedBy" AS approved_by,
        u."approvedAt" AS approved_at,
        u."createdAt" AS created_at,
        u."twoFactorEnabled" AS two_factor_enabled,
        u."preferredTheme" AS preferred_theme
      FROM "session" s
      INNER JOIN "user" u ON u.id = s."userId"
      WHERE s.token = ${sessionToken}
      LIMIT 1
    `;

    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row) {
      return {
        hasCookie: true,
        authenticated: false,
        status: 'UNAUTHENTICATED',
        message: 'Portal SSO session expired or revoked. Sign in at portal.arielmc.com.',
      };
    }

    const expiresAtMs = new Date(String(row.expires_at)).getTime();
    if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) {
      await sql`DELETE FROM "session" WHERE id = ${String(row.session_id)}`.catch(() => {});
      return {
        hasCookie: true,
        authenticated: false,
        status: 'UNAUTHENTICATED',
        message: 'Session expired after 15 minutes of inactivity. Sign in at portal.arielmc.com.',
      };
    }

    const updatedAtMs = row.updated_at ? new Date(String(row.updated_at)).getTime() : 0;
    const isPassive =
      request.headers.get('x-arielmc-passive') === '1' ||
      request.nextUrl.searchParams.get('passive') === '1';
    let effectiveExpiresAtMs = expiresAtMs;
    if (!isPassive && (!Number.isFinite(updatedAtMs) || Date.now() - updatedAtMs >= 60_000)) {
      await sql`
        UPDATE "session"
        SET "expiresAt" = NOW() + interval '15 minutes', "updatedAt" = NOW()
        WHERE id = ${String(row.session_id)}
      `.catch(() => {});
      effectiveExpiresAtMs = Date.now() + 15 * 60 * 1000;
    }

    const email = String(row.email || '').trim().toLowerCase();
    if (!isAllowedArielmcEmail(email)) {
      return {
        hasCookie: true,
        authenticated: false,
        status: 'REJECTED',
        message: 'Only @arielmc.com corporate accounts are permitted.',
      };
    }

    const isSuperAdmin = superAdminEmails.includes(email);
    const approvalStatus = (
      isSuperAdmin ? 'APPROVED' : String(row.approval_status || 'PENDING')
    ) as ApprovalStatus;
    const role = (
      isSuperAdmin ? 'SUPER_ADMIN' : String(row.role || 'VIEWER')
    ) as EnterpriseRole;
    const allowedApps: AppId[] = isSuperAdmin
      ? [...ALL_HUB_APPS]
      : parseAllowedApps(row.allowed_apps);
    const entityAccess = parseJsonStringArray(row.entity_access);

    if (approvalStatus === 'PENDING') {
      return {
        hasCookie: true,
        authenticated: false,
        status: 'PENDING_APPROVAL',
        message: 'Waiting for Super Admin approval (Syed Akramul Hassan) on portal.arielmc.com.',
      };
    }

    if (approvalStatus === 'REJECTED' || approvalStatus === 'SUSPENDED') {
      return {
        hasCookie: true,
        authenticated: false,
        status: approvalStatus,
        message: 'Access has been declined or suspended by the Super Admin.',
      };
    }

    if (role !== 'SUPER_ADMIN' && !allowedApps.includes(appId)) {
      return {
        hasCookie: true,
        authenticated: false,
        status: 'FORBIDDEN',
        message: `Your @arielmc.com account does not have ${appId.toUpperCase()} entitlement.`,
      };
    }

    const user: EnterpriseUser = {
      id: String(row.user_id),
      email,
      fullName: String(row.name || email),
      phone: String(row.phone || ''),
      designation: String(row.designation || (role === 'SUPER_ADMIN' ? 'Managing Director & Founder' : '')),
      department: String(row.department || 'GENERAL'),
      role,
      approvalStatus,
      allowedApps,
      entityAccess: entityAccess.length > 0 ? entityAccess : ['ARIEL_BD'],
      requestedApp: row.requested_app ? String(row.requested_app) : undefined,
      approvedBy: row.approved_by ? String(row.approved_by) : null,
      approvedAt: row.approved_at ? String(row.approved_at) : null,
      createdAt: row.created_at ? new Date(String(row.created_at)).toISOString() : undefined,
      mfaEnabled: Boolean(row.two_factor_enabled),
      preferredTheme: row.preferred_theme ? String(row.preferred_theme) : 'crm-green',
    };

    return {
      hasCookie: true,
      authenticated: true,
      status: 'APPROVED',
      user,
      message: 'Verified via ArielMC Portal Better Auth SSO.',
      sessionRemainingSeconds: Math.max(0, Math.floor((effectiveExpiresAtMs - Date.now()) / 1000)),
    };
  } catch (err) {
    console.error('[neonSso] verification failed:', err);
    return { hasCookie: false };
  }
}

export async function revokeNeonSsoSession(request: NextRequest): Promise<void> {
  const rawCookie = extractBetterAuthRawCookie(request);
  const authDbUrl = getAuthDatabaseUrl();
  const secret = getBetterAuthSecret();
  if (!rawCookie || !authDbUrl || !secret) return;

  const sessionToken = await verifySignedBetterAuthCookie(rawCookie, secret);
  if (!sessionToken) return;

  try {
    const sql = neon(authDbUrl);
    await sql`DELETE FROM "session" WHERE token = ${sessionToken}`;
  } catch {
    // Ignore DB errors during logout cleanup; cookies will still be cleared.
  }
}

export function clearBetterAuthCookies(response: NextResponse): void {
  const isProd = process.env.NODE_ENV === 'production';
  const names = [BETTER_AUTH_COOKIE_DEV, BETTER_AUTH_COOKIE_PROD];
  for (const name of names) {
    response.cookies.set(name, '', {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
    if (isProd) {
      response.cookies.set(name, '', {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
        domain: '.arielmc.com',
        maxAge: 0,
      });
    }
  }
}
