import { NextResponse } from 'next/server';
import type { AppId, EnterpriseRole, EnterpriseUser } from './serverAuth';

export const OPERATOR_SESSION_COOKIE = 'arielmc_operator_session';
export const OPERATOR_SESSION_TTL_SECONDS = 12 * 60 * 60;

export interface OperatorTokenPayload {
  sub: string;
  email: string;
  fullName: string;
  designation: string;
  department: string;
  role: EnterpriseRole;
  allowedApps: AppId[];
  entityAccess: string[];
  exp: number;
}

function getSigningSecret(): string {
  return (
    process.env.ARIELMC_AUTH_SECRET ||
    process.env.PORTAL_SESSION_SECRET ||
    process.env.ARIELMC_SYNC_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'arielmc-enterprise-unified-session-fallback-2026'
  ).trim();
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  const b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  if (typeof atob === 'function') {
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

async function getHmacKey(usage: 'sign' | 'verify'): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await globalThis.crypto.subtle.digest(
    'SHA-256',
    enc.encode(getSigningSecret())
  );
  return globalThis.crypto.subtle.importKey(
    'raw',
    keyMaterial,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage]
  );
}

/**
 * Signs an operator session payload using Web Crypto HMAC-SHA256 (Edge + Node safe).
 */
export async function signOperatorSessionToken(
  user: Omit<OperatorTokenPayload, 'exp'>,
  ttlSeconds = OPERATOR_SESSION_TTL_SECONDS
): Promise<string> {
  const payloadObj: OperatorTokenPayload = {
    ...user,
    exp: Date.now() + ttlSeconds * 1000,
  };
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payloadObj));
  const payloadPart = toBase64Url(payloadBytes);
  const key = await getHmacKey('sign');
  const sigBuf = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payloadPart)
  );
  return `${payloadPart}.${toBase64Url(new Uint8Array(sigBuf))}`;
}

/**
 * Verifies an operator session cookie using Web Crypto HMAC-SHA256.
 */
export async function verifyOperatorSessionToken(
  token: string | undefined | null
): Promise<EnterpriseUser | null> {
  if (!token || typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;

  const payloadPart = token.slice(0, dot);
  const sigPart = token.slice(dot + 1);
  if (!payloadPart || !sigPart) return null;

  try {
    const key = await getHmacKey('verify');
    const sigBytes = fromBase64Url(sigPart);
    const valid = await globalThis.crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer.slice(sigBytes.byteOffset, sigBytes.byteOffset + sigBytes.byteLength) as ArrayBuffer,
      new TextEncoder().encode(payloadPart)
    );
    if (!valid) return null;

    const jsonStr = new TextDecoder().decode(fromBase64Url(payloadPart));
    const data = JSON.parse(jsonStr) as OperatorTokenPayload;
    if (!data?.sub || !data?.email || typeof data.exp !== 'number' || data.exp < Date.now()) {
      return null;
    }

    return {
      id: data.sub,
      email: data.email,
      fullName: data.fullName || data.email,
      phone: '',
      designation: data.designation || '',
      department: data.department || 'EXECUTIVE',
      role: data.role,
      approvalStatus: 'APPROVED',
      allowedApps: Array.isArray(data.allowedApps) ? data.allowedApps : ['erp', 'crm', 'portal', 'saas'],
      entityAccess: Array.isArray(data.entityAccess)
        ? data.entityAccess
        : ['ARIEL_BD', 'ARIEL_UK', 'ARIEL_US', 'ARIEL_EU', 'ARIEL_AU'],
      mfaEnabled: false,
    };
  } catch {
    return null;
  }
}

export function setOperatorSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(OPERATOR_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: OPERATOR_SESSION_TTL_SECONDS,
  });
}

export function clearOperatorSessionCookie(response: NextResponse) {
  response.cookies.delete(OPERATOR_SESSION_COOKIE);
}
