import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  createSignedChallenge,
  verifyAuthenticationAssertion,
  verifyRegistrationPayload,
  verifySignedChallenge,
} from '../src/lib/passkeys';

const SECRET = 'erp-passkey-test-secret';

describe('ERP WebAuthn passkey helpers', () => {
  it('creates and verifies bounded single-purpose registration and login challenges', () => {
    const now = 1_700_000_000_000;
    const reg = createSignedChallenge('register', SECRET, now, 'user-123');
    expect(verifySignedChallenge(reg.cookieValue, 'register', SECRET, now + 1000, 'user-123')).toBe(
      reg.challenge
    );
    expect(verifySignedChallenge(reg.cookieValue, 'login', SECRET, now + 1000)).toBeNull();
    expect(verifySignedChallenge(reg.cookieValue, 'register', SECRET, now + 1000, 'other-user')).toBeNull();
    expect(verifySignedChallenge(reg.cookieValue, 'register', SECRET, now + 6 * 60_000, 'user-123')).toBeNull();
  });

  it('verifies ECDSA P-256 registration and authentication assertions end-to-end', () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const spkiB64 = (publicKey.export({ type: 'spki', format: 'der' }) as Buffer).toString('base64url');
    const rpId = 'erp.arielmc.com';
    const origin = 'https://erp.arielmc.com';
    const challenge = crypto.randomBytes(32).toString('base64url');

    const regClientData = Buffer.from(
      JSON.stringify({ type: 'webauthn.create', challenge, origin })
    ).toString('base64url');
    const rpHash = crypto.createHash('sha256').update(rpId).digest();
    const authData = Buffer.alloc(37);
    rpHash.copy(authData, 0);
    authData[32] = 0x05; // UP + UV
    authData.writeUInt32BE(1, 33);

    const regVerdict = verifyRegistrationPayload({
      clientDataJSON: regClientData,
      authenticatorData: authData.toString('base64url'),
      publicKeySpki: spkiB64,
      alg: -7,
      expectedChallenge: challenge,
      expectedOrigin: origin,
      expectedRpId: rpId,
    });
    expect(regVerdict).toEqual({ ok: true, counter: 1 });

    const loginChallenge = crypto.randomBytes(32).toString('base64url');
    const loginClientDataBuf = Buffer.from(
      JSON.stringify({ type: 'webauthn.get', challenge: loginChallenge, origin })
    );
    const assertAuthData = Buffer.alloc(37);
    rpHash.copy(assertAuthData, 0);
    assertAuthData[32] = 0x05;
    assertAuthData.writeUInt32BE(2, 33);

    const signedData = Buffer.concat([
      assertAuthData,
      crypto.createHash('sha256').update(loginClientDataBuf).digest(),
    ]);
    const sig = crypto.sign('sha256', signedData, privateKey).toString('base64url');

    const authVerdict = verifyAuthenticationAssertion({
      clientDataJSON: loginClientDataBuf.toString('base64url'),
      authenticatorData: assertAuthData.toString('base64url'),
      signature: sig,
      publicKeySpki: spkiB64,
      storedCounter: 1,
      expectedChallenge: loginChallenge,
      expectedOrigin: origin,
      expectedRpId: rpId,
    });
    expect(authVerdict).toEqual({ ok: true, newCounter: 2 });
  });
});
