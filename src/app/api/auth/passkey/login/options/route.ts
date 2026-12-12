import { NextRequest, NextResponse } from 'next/server';
import {
  challengeCookieOptions,
  createSignedChallenge,
  getChallengeSigningSecret,
  isPasskeyStorageConfigured,
  listPasskeysByEmail,
  PASSKEY_CHALLENGE_COOKIE,
  webauthnContextFromRequest,
} from '@/lib/passkeys';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!isPasskeyStorageConfigured()) {
    return NextResponse.json({ ok: false, error: 'Passkeys unavailable.' }, { status: 503 });
  }
  const secret = getChallengeSigningSecret();
  if (!secret) {
    return NextResponse.json({ ok: false, error: 'Signing secret is missing.' }, { status: 503 });
  }

  let body: { email?: string } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const { rpId, origin } = webauthnContextFromRequest(request);
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const allowCredentials = email
    ? (await listPasskeysByEmail(email, rpId)).map((k) => ({
        id: k.id,
        type: 'public-key' as const,
        ...(k.transports.length ? { transports: k.transports as AuthenticatorTransport[] } : {}),
      }))
    : undefined;

  const { challenge, cookieValue } = createSignedChallenge('login', secret, Date.now());
  const options = {
    challenge,
    rpId,
    timeout: 60_000,
    userVerification: 'required' as const,
    ...(allowCredentials && allowCredentials.length > 0 ? { allowCredentials } : {}),
  };

  const res = NextResponse.json({ ok: true, options }, { headers: { 'Cache-Control': 'no-store' } });
  res.cookies.set(PASSKEY_CHALLENGE_COOKIE, cookieValue, challengeCookieOptions(origin));
  return res;
}
