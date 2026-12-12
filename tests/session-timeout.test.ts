import { describe, expect, it } from 'vitest';
import {
  buildTimeoutLoginUrl,
  IDLE_TIMEOUT_MS,
  IDLE_WARNING_MS,
} from '../src/lib/useIdleLogout';
import {
  OPERATOR_SESSION_TTL_SECONDS,
  signOperatorSessionToken,
  verifyOperatorSessionToken,
} from '../src/lib/edgeSession';

describe('ERP session timeout & sliding expiration', () => {
  it('enforces a strict 15-minute (900s) idle timeout and 60s warning window', () => {
    expect(OPERATOR_SESSION_TTL_SECONDS).toBe(900);
    expect(IDLE_TIMEOUT_MS).toBe(15 * 60 * 1000);
    expect(IDLE_WARNING_MS).toBe(60 * 1000);
  });

  it('builds safe timeout redirect URLs without open-redirect vulnerabilities', () => {
    expect(buildTimeoutLoginUrl('/')).toBe('/login?reason=timeout');
    expect(buildTimeoutLoginUrl('/login', '?reason=timeout')).toBe('/login?reason=timeout');
    expect(buildTimeoutLoginUrl('/energy/crm', '?tab=gl')).toBe(
      '/login?reason=timeout&next=%2Fenergy%2Fcrm%3Ftab%3Dgl'
    );
    expect(buildTimeoutLoginUrl('//evil.example')).toBe('/login?reason=timeout');
  });

  it('signs and verifies operator session tokens cleanly', async () => {
    process.env.OPERATOR_SESSION_SECRET = 'test-secret-for-erp-vitest';
    const token = await signOperatorSessionToken({
      sub: 'op-1',
      email: 'tuheen@arielmc.com',
      fullName: 'Syed Akramul Hassan',
      designation: 'Managing Director',
      department: 'EXECUTIVE',
      role: 'SUPER_ADMIN',
      allowedApps: ['erp'],
      entityAccess: ['ARIEL_BD'],
    });
    const verified = await verifyOperatorSessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.email).toBe('tuheen@arielmc.com');
  });
});
