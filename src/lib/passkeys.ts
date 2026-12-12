import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import type { NextRequest } from 'next/server';
import type { AppId, ApprovalStatus, EnterpriseRole, EnterpriseUser } from '@/lib/serverAuth';
import { isAllowedArielmcEmail } from '@/lib/neonSso';

const ALL_HUB_APPS: AppId[] = ['portal', 'erp', 'crm', 'saas', 'datalab'];

export const PASSKEY_CHALLENGE_COOKIE = 'arielmc_erp_webauthn_challenge';
const CHALLENGE_TTL_MS = 5 * 60_000;
const SUPPORTED_ALGS = new Set([-7, -257]); // ES256 (-7) and RS256 (-257)

export interface StoredUserPasskey {
  id: string;
  userId: string;
  email: string;
  rpId: string | null;
  publicKeySpki: string;
  alg: number;
  counter: number;
  transports: string[];
  label: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface RedactedPasskey {
  id: string;
  label: string;
  rpId: string | null;
  transports: string[];
  createdAt: string;
  lastUsedAt: string | null;
}

function getAuthDbUrl(): string {
  return (process.env.AUTH_DATABASE_URL || '').trim();
}

export function isPasskeyStorageConfigured(): boolean {
  return Boolean(getAuthDbUrl());
}

export function getChallengeSigningSecret(): string {
  return (
    process.env.BETTER_AUTH_SECRET ||
    process.env.OPERATOR_SESSION_SECRET ||
    process.env.AUTH_COOKIE_SECRET ||
    ''
  ).trim();
}

let tableEnsured = false;

export async function ensurePortalPasskeyTable(): Promise<boolean> {
  const url = getAuthDbUrl();
  if (!url) return false;
  if (tableEnsured) return true;
  try {
    const sql = neon(url, { fetchOptions: { cache: 'no-store' } });
    await sql`
      CREATE TABLE IF NOT EXISTS public.portal_user_passkeys (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        email TEXT NOT NULL,
        rp_id TEXT,
        public_key_spki TEXT NOT NULL,
        alg INTEGER NOT NULL DEFAULT -7,
        counter BIGINT NOT NULL DEFAULT 0,
        transports JSONB NOT NULL DEFAULT '[]'::jsonb,
        label TEXT NOT NULL DEFAULT 'ERP Device',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        last_used_at TIMESTAMPTZ
      )
    `;
    await sql`ALTER TABLE public.portal_user_passkeys ADD COLUMN IF NOT EXISTS rp_id TEXT`;
    await sql`CREATE INDEX IF NOT EXISTS idx_portal_user_passkeys_user_id ON public.portal_user_passkeys (user_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_portal_user_passkeys_email ON public.portal_user_passkeys (LOWER(email))`;
    tableEnsured = true;
    return true;
  } catch (err) {
    console.warn('[ERP Passkeys] Table init failed:', err);
    return false;
  }
}

function sameSecret(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hostnameOf(hostHeader: string | null | undefined): string {
  const h = (hostHeader ?? '').trim();
  if (!h) return '';
  if (h.startsWith('[')) {
    const end = h.indexOf(']');
    return end > 0 ? h.slice(1, end) : h;
  }
  const colon = h.lastIndexOf(':');
  return colon > 0 && h.indexOf(':') === colon ? h.slice(0, colon) : h;
}

export function webauthnContextFromRequest(req: Request): { rpId: string; origin: string } {
  const rawHost = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? 'localhost:3001')
    .split(',')[0]
    .trim();
  const rawProto = (req.headers.get('x-forwarded-proto') ?? '')
    .split(',')[0]
    .trim();
  const hostname = hostnameOf(rawHost) || 'localhost';
  const proto = rawProto || (hostname === 'localhost' || hostname === '127.0.0.1' ? 'http' : 'https');
  const cleanRpId = hostname.replace(/^\[|\]$/g, '') || 'localhost';
  return { rpId: cleanRpId, origin: `${proto}://${rawHost}` };
}

function rowToPasskey(row: Record<string, unknown>): StoredUserPasskey {
  const rawTransports = row.transports;
  const transports = Array.isArray(rawTransports)
    ? rawTransports.map((v) => String(v))
    : typeof rawTransports === 'string'
      ? (() => {
          try {
            const p = JSON.parse(rawTransports);
            return Array.isArray(p) ? p.map((v) => String(v)) : [];
          } catch {
            return [];
          }
        })()
      : [];

  return {
    id: String(row.id || ''),
    userId: String(row.user_id || ''),
    email: String(row.email || '').toLowerCase(),
    rpId: typeof row.rp_id === 'string' && row.rp_id ? row.rp_id : null,
    publicKeySpki: String(row.public_key_spki || ''),
    alg: Number(row.alg ?? -7),
    counter: Number(row.counter ?? 0),
    transports,
    label: String(row.label || 'ERP Device'),
    createdAt: row.created_at
      ? new Date(String(row.created_at)).toISOString()
      : new Date().toISOString(),
    lastUsedAt: row.last_used_at ? new Date(String(row.last_used_at)).toISOString() : null,
  };
}

export async function listUserPasskeys(userId: string, rpId?: string): Promise<StoredUserPasskey[]> {
  if (!(await ensurePortalPasskeyTable())) return [];
  const sql = neon(getAuthDbUrl(), { fetchOptions: { cache: 'no-store' } });
  const rows = rpId
    ? await sql`
        SELECT id, user_id, email, rp_id, public_key_spki, alg, counter, transports, label, created_at, last_used_at
        FROM public.portal_user_passkeys
        WHERE user_id = ${userId} AND rp_id = ${rpId}
        ORDER BY created_at DESC
        LIMIT 20
      `
    : await sql`
        SELECT id, user_id, email, rp_id, public_key_spki, alg, counter, transports, label, created_at, last_used_at
        FROM public.portal_user_passkeys
        WHERE user_id = ${userId}
        ORDER BY created_at DESC
        LIMIT 20
      `;
  return (Array.isArray(rows) ? rows : []).map((r) => rowToPasskey(r as Record<string, unknown>));
}

export async function listPasskeysByEmail(email: string, rpId: string): Promise<StoredUserPasskey[]> {
  if (!(await ensurePortalPasskeyTable())) return [];
  const sql = neon(getAuthDbUrl(), { fetchOptions: { cache: 'no-store' } });
  const rows = await sql`
    SELECT id, user_id, email, rp_id, public_key_spki, alg, counter, transports, label, created_at, last_used_at
    FROM public.portal_user_passkeys
    WHERE LOWER(email) = LOWER(${email.trim().toLowerCase()}) AND rp_id = ${rpId}
    ORDER BY created_at DESC
    LIMIT 20
  `;
  return (Array.isArray(rows) ? rows : []).map((r) => rowToPasskey(r as Record<string, unknown>));
}

export async function countPasskeys(rpId: string, options?: { email?: string }): Promise<number> {
  if (!(await ensurePortalPasskeyTable())) return 0;
  const sql = neon(getAuthDbUrl(), { fetchOptions: { cache: 'no-store' } });
  const rows = options?.email
    ? await sql`
        SELECT COUNT(*)::int AS c
        FROM public.portal_user_passkeys
        WHERE rp_id = ${rpId} AND LOWER(email) = LOWER(${options.email.trim().toLowerCase()})
      `
    : await sql`
        SELECT COUNT(*)::int AS c
        FROM public.portal_user_passkeys
        WHERE rp_id = ${rpId}
      `;
  const first = Array.isArray(rows) ? (rows[0] as { c?: unknown } | undefined) : undefined;
  return Number(first?.c ?? 0);
}

export async function getPasskeyById(id: string): Promise<StoredUserPasskey | null> {
  if (!(await ensurePortalPasskeyTable())) return null;
  const sql = neon(getAuthDbUrl(), { fetchOptions: { cache: 'no-store' } });
  const rows = await sql`
    SELECT id, user_id, email, rp_id, public_key_spki, alg, counter, transports, label, created_at, last_used_at
    FROM public.portal_user_passkeys
    WHERE id = ${id}
    LIMIT 1
  `;
  const first = Array.isArray(rows) ? rows[0] : null;
  return first ? rowToPasskey(first as Record<string, unknown>) : null;
}

export async function saveUserPasskey(pk: StoredUserPasskey): Promise<StoredUserPasskey> {
  if (!(await ensurePortalPasskeyTable())) {
    throw new Error('Passkey storage unavailable.');
  }
  const sql = neon(getAuthDbUrl(), { fetchOptions: { cache: 'no-store' } });
  const transportsJson = JSON.stringify(pk.transports);
  const rows = await sql`
    INSERT INTO public.portal_user_passkeys
      (id, user_id, email, rp_id, public_key_spki, alg, counter, transports, label, created_at, last_used_at)
    VALUES (
      ${pk.id},
      ${pk.userId},
      ${pk.email.toLowerCase()},
      ${pk.rpId},
      ${pk.publicKeySpki},
      ${pk.alg},
      ${pk.counter},
      ${transportsJson}::jsonb,
      ${pk.label},
      ${pk.createdAt},
      ${pk.lastUsedAt}
    )
    ON CONFLICT (id) DO UPDATE SET
      rp_id = EXCLUDED.rp_id,
      public_key_spki = EXCLUDED.public_key_spki,
      alg = EXCLUDED.alg,
      counter = EXCLUDED.counter,
      transports = EXCLUDED.transports,
      label = EXCLUDED.label
    RETURNING id, user_id, email, rp_id, public_key_spki, alg, counter, transports, label, created_at, last_used_at
  `;
  return rowToPasskey((Array.isArray(rows) ? rows[0] : {}) as Record<string, unknown>);
}

export async function updatePasskeyCounter(id: string, nextCounter: number): Promise<void> {
  if (!(await ensurePortalPasskeyTable())) return;
  const sql = neon(getAuthDbUrl(), { fetchOptions: { cache: 'no-store' } });
  await sql`
    UPDATE public.portal_user_passkeys
    SET counter = ${nextCounter}, last_used_at = NOW()
    WHERE id = ${id}
  `;
}

export async function deleteUserPasskey(id: string, userId: string): Promise<boolean> {
  if (!(await ensurePortalPasskeyTable())) return false;
  const sql = neon(getAuthDbUrl(), { fetchOptions: { cache: 'no-store' } });
  const rows = await sql`
    DELETE FROM public.portal_user_passkeys
    WHERE id = ${id} AND user_id = ${userId}
    RETURNING id
  `;
  return Array.isArray(rows) && rows.length > 0;
}

export function redactPasskey(pk: StoredUserPasskey): RedactedPasskey {
  return {
    id: pk.id,
    label: pk.label,
    rpId: pk.rpId,
    transports: pk.transports,
    createdAt: pk.createdAt,
    lastUsedAt: pk.lastUsedAt,
  };
}

export function createSignedChallenge(
  kind: 'register' | 'login',
  secret: string,
  now = Date.now(),
  boundUserId?: string
): { challenge: string; cookieValue: string } {
  const challenge = crypto.randomBytes(32).toString('base64url');
  const payloadObj: Record<string, unknown> = {
    c: challenge,
    k: kind,
    exp: now + CHALLENGE_TTL_MS,
  };
  if (boundUserId) {
    payloadObj.u = boundUserId;
  }
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return { challenge, cookieValue: `${payload}.${sig}` };
}

export function verifySignedChallenge(
  cookieValue: string | undefined,
  expectedKind: 'register' | 'login',
  secret: string,
  now = Date.now(),
  expectedUserId?: string
): string | null {
  if (!cookieValue || !secret) return null;
  const dot = cookieValue.indexOf('.');
  if (dot <= 0) return null;
  const payload = cookieValue.slice(0, dot);
  const sig = cookieValue.slice(dot + 1);
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  if (!sameSecret(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      c?: unknown;
      k?: unknown;
      exp?: unknown;
      u?: unknown;
    };
    if (
      typeof parsed.c !== 'string' ||
      parsed.k !== expectedKind ||
      typeof parsed.exp !== 'number' ||
      now > parsed.exp
    ) {
      return null;
    }
    if (expectedUserId && parsed.u !== expectedUserId) {
      return null;
    }
    return parsed.c;
  } catch {
    return null;
  }
}

export function cookieFromHeader(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    if (part.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return undefined;
}

export function challengeCookieFromRequest(req: Request): string | undefined {
  return cookieFromHeader(req.headers.get('cookie'), PASSKEY_CHALLENGE_COOKIE);
}

export function challengeCookieOptions(origin: string) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 300,
    secure: origin.startsWith('https://'),
  };
}

export function parseAuthenticatorData(authData: Buffer): {
  rpIdHash: Buffer;
  up: boolean;
  uv: boolean;
  counter: number;
} | null {
  if (authData.length < 37) return null;
  const rpIdHash = authData.subarray(0, 32);
  const flags = authData[32];
  const counter = authData.readUInt32BE(33);
  return {
    rpIdHash,
    up: Boolean(flags & 0x01),
    uv: Boolean(flags & 0x04),
    counter,
  };
}

function parseClientData(clientDataB64: string): {
  buf: Buffer;
  type: string;
  challenge: string;
  origin: string;
} | null {
  try {
    const buf = Buffer.from(clientDataB64, 'base64url');
    const json = JSON.parse(buf.toString('utf8')) as {
      type?: unknown;
      challenge?: unknown;
      origin?: unknown;
    };
    if (
      typeof json.type !== 'string' ||
      typeof json.challenge !== 'string' ||
      typeof json.origin !== 'string'
    ) {
      return null;
    }
    return { buf, type: json.type, challenge: json.challenge, origin: json.origin };
  } catch {
    return null;
  }
}

export function verifyRegistrationPayload(input: {
  clientDataJSON: string;
  authenticatorData: string;
  publicKeySpki: string;
  alg: number;
  expectedChallenge: string;
  expectedOrigin: string;
  expectedRpId: string;
}): { ok: true; counter: number } | { ok: false; error: string } {
  if (!SUPPORTED_ALGS.has(input.alg)) {
    return { ok: false, error: `Unsupported key algorithm (${input.alg}).` };
  }

  const clientData = parseClientData(input.clientDataJSON);
  if (!clientData) return { ok: false, error: 'Malformed clientDataJSON.' };
  if (clientData.type !== 'webauthn.create') {
    return { ok: false, error: 'Invalid ceremony type.' };
  }
  if (!sameSecret(clientData.challenge, input.expectedChallenge)) {
    return { ok: false, error: 'Challenge mismatch.' };
  }
  if (clientData.origin !== input.expectedOrigin) {
    return { ok: false, error: 'Origin mismatch.' };
  }

  const authDataBuf = Buffer.from(input.authenticatorData, 'base64url');
  const parsedAuth = parseAuthenticatorData(authDataBuf);
  if (!parsedAuth) return { ok: false, error: 'Invalid authenticatorData.' };

  const expectedRpHash = crypto.createHash('sha256').update(input.expectedRpId).digest();
  if (!crypto.timingSafeEqual(parsedAuth.rpIdHash, expectedRpHash)) {
    return { ok: false, error: 'RP ID mismatch.' };
  }
  if (!parsedAuth.up) {
    return { ok: false, error: 'User presence check was not satisfied.' };
  }

  try {
    const keyBuf = Buffer.from(input.publicKeySpki, 'base64url');
    crypto.createPublicKey({ key: keyBuf, format: 'der', type: 'spki' });
  } catch {
    return { ok: false, error: 'Invalid public key SPKI payload.' };
  }

  return { ok: true, counter: parsedAuth.counter };
}

export function verifyAuthenticationAssertion(input: {
  clientDataJSON: string;
  authenticatorData: string;
  signature: string;
  publicKeySpki: string;
  storedCounter: number;
  expectedChallenge: string;
  expectedOrigin: string;
  expectedRpId: string;
}): { ok: true; newCounter: number } | { ok: false; error: string } {
  const clientData = parseClientData(input.clientDataJSON);
  if (!clientData) return { ok: false, error: 'Malformed clientDataJSON.' };
  if (clientData.type !== 'webauthn.get') {
    return { ok: false, error: 'Invalid ceremony type.' };
  }
  if (!sameSecret(clientData.challenge, input.expectedChallenge)) {
    return { ok: false, error: 'Challenge mismatch or expired.' };
  }
  if (clientData.origin !== input.expectedOrigin) {
    return { ok: false, error: 'Origin mismatch.' };
  }

  const authDataBuf = Buffer.from(input.authenticatorData, 'base64url');
  const parsedAuth = parseAuthenticatorData(authDataBuf);
  if (!parsedAuth) return { ok: false, error: 'Invalid authenticatorData.' };

  const expectedRpHash = crypto.createHash('sha256').update(input.expectedRpId).digest();
  if (!crypto.timingSafeEqual(parsedAuth.rpIdHash, expectedRpHash)) {
    return { ok: false, error: 'RP ID mismatch.' };
  }
  if (!parsedAuth.up || !parsedAuth.uv) {
    return { ok: false, error: 'Biometric / user verification check required.' };
  }

  if (
    input.storedCounter > 0 &&
    parsedAuth.counter > 0 &&
    parsedAuth.counter <= input.storedCounter
  ) {
    return { ok: false, error: 'Authenticator signature counter anomaly detected.' };
  }

  try {
    const pubKey = crypto.createPublicKey({
      key: Buffer.from(input.publicKeySpki, 'base64url'),
      format: 'der',
      type: 'spki',
    });
    const clientDataHash = crypto.createHash('sha256').update(clientData.buf).digest();
    const signedData = Buffer.concat([authDataBuf, clientDataHash]);
    const sigBuf = Buffer.from(input.signature, 'base64url');
    const valid = crypto.verify('sha256', signedData, pubKey, sigBuf);
    if (!valid) {
      return { ok: false, error: 'Biometric signature verification failed.' };
    }
  } catch {
    return { ok: false, error: 'Malformed cryptographic signature or public key.' };
  }

  return { ok: true, newCounter: parsedAuth.counter };
}

function parseJsonStringArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
      } catch {
        // fallback below
      }
    }
    return trimmed
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function signBetterAuthToken(sessionToken: string, secret: string): string {
  const sig = crypto.createHmac('sha256', secret).update(sessionToken).digest('base64');
  return `${sessionToken}.${sig}`;
}

export async function issueNeonSessionForPasskeyUser(
  userId: string,
  appId: AppId,
  superAdminEmails: string[],
  request: NextRequest
): Promise<
  | { ok: true; user: EnterpriseUser; signedCookieValue: string }
  | { ok: false; status: number; error: string }
> {
  const authDbUrl = getAuthDbUrl();
  const secret = (process.env.BETTER_AUTH_SECRET || '').trim();
  if (!authDbUrl || !secret) {
    return { ok: false, status: 503, error: 'Authentication service is not configured.' };
  }

  try {
    const sql = neon(authDbUrl, { fetchOptions: { cache: 'no-store' } });
    const rows = await sql`
      SELECT
        id AS user_id,
        email,
        name,
        phone,
        designation,
        department,
        role,
        "approvalStatus" AS approval_status,
        "allowedApps" AS allowed_apps,
        "entityAccess" AS entity_access,
        "twoFactorEnabled" AS two_factor_enabled
      FROM "user"
      WHERE id = ${userId}
      LIMIT 1
    `;
    const row = Array.isArray(rows) ? (rows[0] as Record<string, unknown> | undefined) : undefined;
    if (!row) {
      return { ok: false, status: 403, error: 'Account record not found for this passkey.' };
    }

    const email = String(row.email || '').trim().toLowerCase();
    if (!isAllowedArielmcEmail(email)) {
      return { ok: false, status: 403, error: 'Only @arielmc.com corporate accounts may sign in.' };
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

    if (approvalStatus !== 'APPROVED') {
      return { ok: false, status: 403, error: `Account status is ${approvalStatus}. Access denied.` };
    }
    if (role !== 'SUPER_ADMIN' && !allowedApps.includes(appId)) {
      return {
        ok: false,
        status: 403,
        error: `Access to "${appId.toUpperCase()}" has not been granted for your account.`,
      };
    }

    const sessionId = crypto.randomUUID();
    const sessionToken = crypto.randomBytes(24).toString('base64url');
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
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
        'login_passkey',
        ${appId.toUpperCase()},
        ${ip},
        ${ua}
      )
    `.catch(() => {});

    return {
      ok: true,
      signedCookieValue: signBetterAuthToken(sessionToken, secret),
      user: {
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
      },
    };
  } catch (err) {
    console.error('[ERP Passkeys] session issue error:', err);
    return { ok: false, status: 500, error: 'Unable to issue authenticated session.' };
  }
}
