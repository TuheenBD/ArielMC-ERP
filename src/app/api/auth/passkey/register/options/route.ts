import { NextRequest, NextResponse } from 'next/server';
import { verifySessionFromRequest } from '@/lib/serverAuth';
import {
  challengeCookieOptions,
  createSignedChallenge,
  getChallengeSigningSecret,
  isPasskeyStorageConfigured,
  listUserPasskeys,
  PASSKEY_CHALLENGE_COOKIE,
  webauthnContextFromRequest,
} from '@/lib/passkeys';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const session = await verifySessionFromRequest(request, 'erp');
  if (!session.authenticated) {
    return NextResponse.json({ ok: false, error: 'Authentication required.' }, { status: 401 });
  }
  if (!isPasskeyStorageConfigured()) {
    return NextResponse.json({ ok: false, error: 'Passkey database is not configured.' }, { status: 503 });
  }
  const secret = getChallengeSigningSecret();
  if (!secret) {
    return NextResponse.json({ ok: false, error: 'Signing secret is missing.' }, { status: 503 });
  }

  const { rpId, origin } = webauthnContextFromRequest(request);
  const existing = await listUserPasskeys(session.user.id, rpId);
  const { challenge, cookieValue } = createSignedChallenge('register', secret, Date.now(), session.user.id);

  const userIdBytes = Buffer.from(session.user.id, 'utf8').toString('base64url');
  const options = {
    rp: { name: 'ArielMC™ ERP', id: rpId },
    user: {
      id: userIdBytes,
      name: session.user.email,
      displayName: session.user.fullName || session.user.email,
    },
    challenge,
    pubKeyCredParams: [
      { type: 'public-key' as const, alg: -7 },
      { type: 'public-key' as const, alg: -257 },
    ],
    timeout: 60_000,
    attestation: 'none' as const,
    authenticatorSelection: {
      authenticatorAttachment: 'platform' as const,
      residentKey: 'preferred' as const,
      userVerification: 'required' as const,
    },
    excludeCredentials: existing.map((k) => ({ id: k.id, type: 'public-key' as const })),
  };

  const res = NextResponse.json({ ok: true, options }, { headers: { 'Cache-Control': 'no-store' } });
  res.cookies.set(PASSKEY_CHALLENGE_COOKIE, cookieValue, challengeCookieOptions(origin));
  return res;
}
