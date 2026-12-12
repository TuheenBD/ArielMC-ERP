import { NextRequest, NextResponse } from 'next/server';
import { verifySessionFromRequest } from '@/lib/serverAuth';
import {
  challengeCookieFromRequest,
  challengeCookieOptions,
  getChallengeSigningSecret,
  isPasskeyStorageConfigured,
  PASSKEY_CHALLENGE_COOKIE,
  redactPasskey,
  saveUserPasskey,
  verifyRegistrationPayload,
  verifySignedChallenge,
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

  let body: {
    id?: string;
    label?: string;
    transports?: string[];
    clientDataJSON?: string;
    authenticatorData?: string;
    publicKeySpki?: string;
    alg?: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  }

  if (
    typeof body.id !== 'string' ||
    !body.id ||
    typeof body.clientDataJSON !== 'string' ||
    typeof body.authenticatorData !== 'string' ||
    typeof body.publicKeySpki !== 'string'
  ) {
    return NextResponse.json({ ok: false, error: 'Missing required passkey fields.' }, { status: 400 });
  }

  const rawChallenge = challengeCookieFromRequest(request);
  const expectedChallenge = verifySignedChallenge(
    rawChallenge,
    'register',
    secret,
    Date.now(),
    session.user.id
  );
  if (!expectedChallenge) {
    return NextResponse.json(
      { ok: false, error: 'Passkey challenge expired. Please try again.' },
      { status: 400 }
    );
  }

  const { rpId, origin } = webauthnContextFromRequest(request);
  const verdict = verifyRegistrationPayload({
    clientDataJSON: body.clientDataJSON,
    authenticatorData: body.authenticatorData,
    publicKeySpki: body.publicKeySpki,
    alg: typeof body.alg === 'number' ? body.alg : -7,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRpId: rpId,
  });

  if (!verdict.ok) {
    return NextResponse.json({ ok: false, error: verdict.error }, { status: 400 });
  }

  const cleanLabel = String(body.label || 'ERP Face ID / Touch ID').trim().slice(0, 64) || 'ERP Device';
  const saved = await saveUserPasskey({
    id: body.id,
    userId: session.user.id,
    email: session.user.email,
    rpId,
    publicKeySpki: body.publicKeySpki,
    alg: typeof body.alg === 'number' ? body.alg : -7,
    counter: verdict.counter,
    transports: Array.isArray(body.transports) ? body.transports.map(String) : ['internal'],
    label: cleanLabel,
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
  });

  const res = NextResponse.json({ ok: true, passkey: redactPasskey(saved) });
  res.cookies.set(PASSKEY_CHALLENGE_COOKIE, '', { ...challengeCookieOptions(origin), maxAge: 0 });
  return res;
}
