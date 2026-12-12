'use client';

function bufferToBase64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUint8Array(b64u: string): Uint8Array {
  const pad = '='.repeat((4 - (b64u.length % 4)) % 4);
  const b64 = (b64u + pad).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(u8: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(u8.byteLength);
  copy.set(u8);
  return copy.buffer;
}

export function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    Boolean(navigator?.credentials?.create) &&
    Boolean(navigator?.credentials?.get)
  );
}

export async function isPlatformAuthenticatorAvailable(): Promise<boolean> {
  if (!isWebAuthnSupported()) return false;
  try {
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export interface ServerRegistrationOptions {
  rp: { name: string; id: string };
  user: { id: string; name: string; displayName: string };
  challenge: string;
  pubKeyCredParams: Array<{ type: 'public-key'; alg: number }>;
  timeout: number;
  attestation: AttestationConveyancePreference;
  authenticatorSelection: AuthenticatorSelectionCriteria;
  excludeCredentials?: Array<{ id: string; type: 'public-key' }>;
}

export async function startPasskeyRegistration(
  options: ServerRegistrationOptions,
  label?: string
): Promise<{
  id: string;
  label?: string;
  transports: string[];
  clientDataJSON: string;
  authenticatorData: string;
  publicKeySpki: string;
  alg: number;
}> {
  const publicKey: PublicKeyCredentialCreationOptions = {
    rp: options.rp,
    user: {
      id: toArrayBuffer(base64UrlToUint8Array(options.user.id)),
      name: options.user.name,
      displayName: options.user.displayName,
    },
    challenge: toArrayBuffer(base64UrlToUint8Array(options.challenge)),
    pubKeyCredParams: options.pubKeyCredParams,
    timeout: options.timeout,
    attestation: options.attestation,
    authenticatorSelection: options.authenticatorSelection,
    excludeCredentials: (options.excludeCredentials ?? []).map((c) => ({
      id: toArrayBuffer(base64UrlToUint8Array(c.id)),
      type: 'public-key',
    })),
  };

  const cred = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential | null;
  if (!cred) {
    throw new Error('Passkey creation was cancelled.');
  }

  const resp = cred.response as AuthenticatorAttestationResponse;
  if (!resp || typeof resp.getPublicKey !== 'function' || typeof resp.getAuthenticatorData !== 'function') {
    throw new Error('This browser does not support standard WebAuthn L2 public key export.');
  }

  const spki = resp.getPublicKey();
  const authData = resp.getAuthenticatorData();
  if (!spki || !authData) {
    throw new Error('Missing cryptographic public key from authenticator.');
  }

  const alg = typeof resp.getPublicKeyAlgorithm === 'function' ? resp.getPublicKeyAlgorithm() : -7;
  const transports = typeof resp.getTransports === 'function' ? resp.getTransports() : ['internal'];

  return {
    id: cred.id,
    label,
    transports,
    clientDataJSON: bufferToBase64Url(resp.clientDataJSON),
    authenticatorData: bufferToBase64Url(authData),
    publicKeySpki: bufferToBase64Url(spki),
    alg,
  };
}

export interface ServerAuthenticationOptions {
  challenge: string;
  rpId: string;
  timeout: number;
  userVerification: UserVerificationRequirement;
  allowCredentials?: Array<{
    id: string;
    type: 'public-key';
    transports?: AuthenticatorTransport[];
  }>;
}

export async function startPasskeyAuthentication(options: ServerAuthenticationOptions): Promise<{
  id: string;
  clientDataJSON: string;
  authenticatorData: string;
  signature: string;
  userHandle: string | null;
}> {
  const publicKey: PublicKeyCredentialRequestOptions = {
    challenge: toArrayBuffer(base64UrlToUint8Array(options.challenge)),
    rpId: options.rpId,
    timeout: options.timeout,
    userVerification: options.userVerification,
    allowCredentials: (options.allowCredentials ?? []).map((c) => ({
      id: toArrayBuffer(base64UrlToUint8Array(c.id)),
      type: 'public-key',
      ...(c.transports?.length ? { transports: c.transports } : {}),
    })),
  };

  const cred = (await navigator.credentials.get({ publicKey })) as PublicKeyCredential | null;
  if (!cred) {
    throw new Error('Face ID / Touch ID verification was cancelled.');
  }

  const resp = cred.response as AuthenticatorAssertionResponse;
  return {
    id: cred.id,
    clientDataJSON: bufferToBase64Url(resp.clientDataJSON),
    authenticatorData: bufferToBase64Url(resp.authenticatorData),
    signature: bufferToBase64Url(resp.signature),
    userHandle: resp.userHandle ? bufferToBase64Url(resp.userHandle) : null,
  };
}

export function detectDevicePasskeyLabel(): string {
  if (typeof navigator === 'undefined') return 'ERP Device';
  const ua = navigator.userAgent || '';
  if (/iPhone/i.test(ua)) return 'iPhone Face ID';
  if (/iPad/i.test(ua)) return 'iPad Face ID / Touch ID';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac Touch ID';
  if (/Android/i.test(ua)) return 'Android Biometrics';
  if (/Windows/i.test(ua)) return 'Windows Hello';
  return 'ERP Passkey';
}
