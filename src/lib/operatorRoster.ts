import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';
import type { AppId, EnterpriseRole, EnterpriseUser } from './serverAuth';

export interface CoreOperator {
  id: string;
  name: string;
  email: string;
  role: EnterpriseRole;
  designation: string;
  department: string;
  allowedApps: AppId[];
  entityAccess: string[];
  hash: string;
}

export const SHARED_ZOHO_DESKS = ['info@arielmc.com', 'compliance@arielmc.com'] as const;

export const CORE_OPERATORS: CoreOperator[] = [
  {
    id: 'tuheen',
    name: 'Syed Akramul Hassan',
    email: 'tuheen@arielmc.com',
    role: 'SUPER_ADMIN',
    designation: 'Founder, Managing Director',
    department: 'EXECUTIVE',
    allowedApps: ['erp', 'crm', 'portal', 'saas'],
    entityAccess: ['ARIEL_BD', 'ARIEL_UK', 'ARIEL_US', 'ARIEL_EU', 'ARIEL_AU'],
    hash: 'd473f15e7987400d9e2250d848144919:a7e427ee8765d86ae288eb5288a8f4d358485d514d23c7e3dc5d892bb5c3625433982e0e26628c4271755e235a15b56e60de401a38810f44080d764afa13b680',
  },
  {
    id: 'mahbub',
    name: 'Mahbub J Mushtaque',
    email: 'mahbub@arielmc.com',
    role: 'DIRECTOR',
    designation: 'Director, Business Development',
    department: 'BUSINESS_DEVELOPMENT',
    allowedApps: ['erp', 'crm', 'portal', 'saas'],
    entityAccess: ['ARIEL_BD', 'ARIEL_UK', 'ARIEL_US', 'ARIEL_EU', 'ARIEL_AU'],
    hash: '803398bb57d022ab1fbaebaf55e01c20:9440d7c8f5668cf9bdeb513063002e452d9c2c32cc62b036abf54dbc4f1a04b315e90fa5201cfd2122cfae7c5d1ed43d1ddcd66c83f761b5178ccca963f53dc0',
  },
  {
    id: 'razib',
    name: 'Razib Hasan',
    email: 'razib@arielmc.com',
    role: 'DIRECTOR',
    designation: 'Director, Sales',
    department: 'SALES',
    allowedApps: ['erp', 'crm', 'portal', 'saas'],
    entityAccess: ['ARIEL_BD', 'ARIEL_UK', 'ARIEL_US', 'ARIEL_EU', 'ARIEL_AU'],
    hash: 'ebdca4abe164cda706854fbcbac1e320:f75bdca8e0137d3f740a349a3acd1e8d938df4f161497dfb5df6f77e11f84b647560f7cd747aba8359892fc1ed4a985a6c579ffb8806b98b9401866856576be3',
  },
  {
    id: 'tofazzle',
    name: 'Tofazzle Hossain',
    email: 'tofazzle.hossain@arielmc.com',
    role: 'SOURCING_DIRECTOR',
    designation: 'Director, Sourcing',
    department: 'SOURCING',
    allowedApps: ['erp', 'crm', 'portal', 'saas'],
    entityAccess: ['ARIEL_BD', 'ARIEL_UK', 'ARIEL_US', 'ARIEL_EU', 'ARIEL_AU'],
    hash: '',
  },
  {
    id: 'taosiat',
    name: 'Syed Taosiat Hassan',
    email: 'taosiat@arielmc.com',
    role: 'EXECUTIVE_SALES_MARKETING',
    designation: 'Executive (Business Development)',
    department: 'BUSINESS_DEVELOPMENT',
    allowedApps: ['erp', 'crm', 'portal', 'saas'],
    entityAccess: ['ARIEL_BD', 'ARIEL_UK', 'ARIEL_US', 'ARIEL_EU', 'ARIEL_AU'],
    hash: '551f440caaab6021147ba234a02d9a0d:3dfec8b401abdc3dbd070784dca506c36767b322e97e0078c2fbae2b2aae086e7a007e5e6a644eb6ee4b299cddecd04eddc900c179463f3c2d093f8efab4c748',
  },
];

export function resolveCoreOperator(identifier: string): CoreOperator | null {
  const norm = String(identifier || '').trim().toLowerCase();
  if (!norm) return null;
  return (
    CORE_OPERATORS.find(
      (op) => op.id === norm || op.email.toLowerCase() === norm
    ) || null
  );
}

export function coreOperatorToEnterpriseUser(op: CoreOperator): EnterpriseUser {
  return {
    id: op.id,
    email: op.email,
    fullName: op.name,
    phone: '',
    designation: op.designation,
    department: op.department,
    role: op.role,
    approvalStatus: 'APPROVED',
    allowedApps: op.allowedApps,
    entityAccess: op.entityAccess,
    mfaEnabled: false,
  };
}

function verifyScryptHash(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(String(password), salt, expected.length);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

async function lookupRedisPasswordHash(operatorId: string): Promise<string | null> {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim().replace(/\/+$/, '');
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim();
  if (!url || !token) return null;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(['GET', `arielmc:portal:pw:${operatorId}`]),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const body = await res.json();
    return typeof body?.result === 'string' ? body.result : null;
  } catch {
    return null;
  }
}

export async function verifyCoreOperatorPassword(
  op: CoreOperator,
  password: string
): Promise<boolean> {
  const plain = String(password || '');
  if (!plain) return false;

  const redisHash = await lookupRedisPasswordHash(op.id);
  if (redisHash) {
    return verifyScryptHash(plain, redisHash);
  }

  const envKey = op.id.toUpperCase();
  const envPlain = process.env[`PORTAL_PASS_${envKey}`];
  if (envPlain) {
    const a = Buffer.from(plain);
    const b = Buffer.from(envPlain);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  const envHash = process.env[`PORTAL_HASH_${envKey}`];
  if (envHash) {
    return verifyScryptHash(plain, envHash);
  }

  return verifyScryptHash(plain, op.hash);
}

function formatDhakaTime(date: Date): string {
  try {
    return (
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Dhaka',
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }).format(date) + ' BST'
    );
  } catch {
    return date.toISOString();
  }
}

export async function recordPortalAuditEvent(
  request: NextRequest,
  params: {
    app: 'erp' | 'crm' | 'saas' | 'portal';
    operator: { id: string; name?: string; fullName?: string; email: string } | null;
    action: string;
    target: string;
    attemptedId?: string;
  }
): Promise<void> {
  const webhookUrl = (process.env.ARIELMC_PORTAL_AUDIT_WEBHOOK_URL || '').trim();
  if (!webhookUrl) return;

  const now = new Date();
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';

  const event = {
    timestamp: now.toISOString(),
    dhakaTime: formatDhakaTime(now),
    app: params.app,
    operatorId: params.operator ? params.operator.id : 'unknown',
    operatorName: params.operator
      ? params.operator.fullName || params.operator.name || params.operator.email
      : String(params.attemptedId || 'Unknown').slice(0, 80),
    operatorEmail: params.operator ? params.operator.email : '',
    action: params.action,
    target: params.target,
    ip,
    userAgent: (request.headers.get('user-agent') || '').slice(0, 140),
  };

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const secret = (process.env.ARIELMC_PORTAL_AUDIT_SECRET || '').trim();
  if (secret) headers['x-arielmc-audit-secret'] = secret;

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(event),
      cache: 'no-store',
    });
  } catch (err) {
    console.warn(`[${params.app.toUpperCase()} Audit] Webhook dispatch failed:`, err);
  }
}
