import { NextRequest, NextResponse } from 'next/server';
import {
  challengeCookieFromRequest,
  challengeCookieOptions,
  getChallengeSigningSecret,
  getPasskeyById,
  isPasskeyStorageConfigured,
  issueNeonSessionForPasskeyUser,
  PASSKEY_CHALLENGE_COOKIE,
  updatePasskeyCounter,
  verifyAuthenticationAssertion,
  verifySignedChallenge,
  webauthnContextFromRequest,
} from '@/lib/passkeys';
import { getSuperAdminEmails } from '@/lib/serverAuth';
import { setNeonBetterAuthCookie } from '@/lib/neonPasswordAuth';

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

  let body: {
    id?: string;
    clientDataJSON?: string;
    authenticatorData?: string;
    signature?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (
    typeof body.id !== 'string' ||
    !body.id ||
    typeof body.clientDataJSON !== 'string' ||
    typeof body.authenticatorData !== 'string' ||
    typeof body.signature !== 'string'
  ) {
    return NextResponse.json({ ok: false, error: 'Missing required assertion fields.' }, { status: 400 });
  }

  const rawChallenge = challengeCookieFromRequest(request);
  const expectedChallenge = verifySignedChallenge(rawChallenge, 'login', secret, Date.now());
  if (!expectedChallenge) {
    return NextResponse.json(
      { ok: false, error: 'Passkey challenge expired. Please try again.' },
      { status: 401 }
    );
  }

  const stored = await getPasskeyById(body.id);
  if (!stored) {
    return NextResponse.json({ ok: false, error: 'Recognized passkey not found.' }, { status: 401 });
  }

  const { rpId, origin } = webauthnContextFromRequest(request);
  const verdict = verifyAuthenticationAssertion({
    clientDataJSON: body.clientDataJSON,
    authenticatorData: body.authenticatorData,
    signature: body.signature,
    publicKeySpki: stored.publicKeySpki,
    storedCounter: stored.counter,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRpId: rpId,
  });

  if (!verdict.ok) {
    return NextResponse.json({ ok: false, error: verdict.error }, { status: 401 });
  }

  const issued = await issueNeonSessionForPasskeyUser(
    stored.userId,
    'erp',
    getSuperAdminEmails(),
    request
  );
  if (!issued.ok) {
    return NextResponse.json({ ok: false, error: issued.error }, { status: issued.status });
  }

  await updatePasskeyCounter(stored.id, verdict.newCounter);

  const res = NextResponse.json({
    ok: true,
    user: issued.user,
  });
  setNeonBetterAuthCookie(res, issued.signedCookieValue);
  res.cookies.set(PASSKEY_CHALLENGE_COOKIE, '', { ...challengeCookieOptions(origin), maxAge: 0 });
  return res;
}
