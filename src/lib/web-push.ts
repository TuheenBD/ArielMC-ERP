import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { neon } from '@neondatabase/serverless';
import * as webpushNamespace from 'web-push';

const webpush: typeof import('web-push') =
  ((webpushNamespace as unknown as { default?: typeof import('web-push') }).default ??
    webpushNamespace) as typeof import('web-push');

const VAPID_CONFIG_ID = 'vapid_erp_v1';
const DEFAULT_SUBJECT = 'mailto:info@arielmc.com';
const PUSH_CONFIG_FILE = 'arielmc-erp-push-config.json';
const PUSH_SUBS_FILE = 'arielmc-erp-push-subs.json';

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export interface StoredPushSubscription {
  id: string;
  userId: string;
  userEmail: string;
  appId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  label: string;
  platform: string;
  userAgent: string;
  createdAt: string;
  lastSentAt: string | null;
}

export interface RedactedPushSubscription {
  id: string;
  endpoint: string;
  label: string;
  platform: string;
  createdAt: string;
  lastSentAt: string | null;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  badgeCount?: number;
}

export interface PushDeliverySummary {
  sent: number;
  failed: number;
  pruned: number;
  total: number;
  errors: string[];
}

let tablesEnsured = false;
let cachedVapid: VapidKeys | null = null;

export function resetPushCacheForTests(): void {
  tablesEnsured = false;
  cachedVapid = null;
}

function getAuthDbUrl(): string {
  return (process.env.AUTH_DATABASE_URL || '').trim();
}

function fallbackDataPath(filename: string): string {
  const dir = (process.env.ARIELMC_PUSH_DATA_DIR || path.join(os.tmpdir(), 'arielmc-push')).trim();
  return path.join(dir, filename);
}

function readJsonFile<T>(filename: string, fallback: T): T {
  try {
    const p = fallbackDataPath(filename);
    if (!fs.existsSync(p)) return fallback;
    return JSON.parse(fs.readFileSync(p, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile(filename: string, data: unknown): void {
  const p = fallbackDataPath(filename);
  const dir = path.dirname(p);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = `${p}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, p);
}

async function ensurePushTables(): Promise<boolean> {
  const url = getAuthDbUrl();
  if (!url) return false;
  if (tablesEnsured) return true;
  try {
    const sql = neon(url, { fetchOptions: { cache: 'no-store' } });
    await sql`
      CREATE TABLE IF NOT EXISTS public.portal_push_config (
        id TEXT PRIMARY KEY,
        public_key TEXT NOT NULL,
        private_key TEXT NOT NULL,
        subject TEXT NOT NULL DEFAULT 'mailto:info@arielmc.com',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS public.portal_push_subscriptions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL DEFAULT '',
        user_email TEXT NOT NULL DEFAULT '',
        app_id TEXT NOT NULL DEFAULT 'erp',
        endpoint TEXT UNIQUE NOT NULL,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        label TEXT NOT NULL DEFAULT 'ArielMC Device',
        platform TEXT NOT NULL DEFAULT 'unknown',
        user_agent TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        last_sent_at TIMESTAMPTZ
      )
    `;
    await sql`CREATE INDEX IF NOT EXISTS idx_portal_push_subs_user ON public.portal_push_subscriptions (user_id)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_portal_push_subs_email_app ON public.portal_push_subscriptions (LOWER(user_email), app_id)`;
    tablesEnsured = true;
    return true;
  } catch (err) {
    console.warn('[ERP WebPush] Table init failed, falling back:', err);
    return false;
  }
}

export async function getVapidKeys(): Promise<VapidKeys> {
  const envPublic = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const envPrivate = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const envSubject = (process.env.VAPID_SUBJECT || DEFAULT_SUBJECT).trim() || DEFAULT_SUBJECT;

  if (envPublic && envPrivate) {
    return { publicKey: envPublic, privateKey: envPrivate, subject: envSubject };
  }

  if (cachedVapid) return cachedVapid;

  if (await ensurePushTables()) {
    const sql = neon(getAuthDbUrl(), { fetchOptions: { cache: 'no-store' } });
    const existing = await sql`
      SELECT public_key, private_key, subject
      FROM public.portal_push_config
      WHERE id = ${VAPID_CONFIG_ID}
      LIMIT 1
    `;
    if (Array.isArray(existing) && existing.length > 0) {
      const row = existing[0] as Record<string, unknown>;
      cachedVapid = {
        publicKey: String(row.public_key),
        privateKey: String(row.private_key),
        subject: String(row.subject || DEFAULT_SUBJECT),
      };
      return cachedVapid;
    }

    const generated = webpush.generateVAPIDKeys();
    await sql`
      INSERT INTO public.portal_push_config (id, public_key, private_key, subject)
      VALUES (${VAPID_CONFIG_ID}, ${generated.publicKey}, ${generated.privateKey}, ${envSubject})
      ON CONFLICT (id) DO NOTHING
    `;
    const reread = await sql`
      SELECT public_key, private_key, subject
      FROM public.portal_push_config
      WHERE id = ${VAPID_CONFIG_ID}
      LIMIT 1
    `;
    if (Array.isArray(reread) && reread.length > 0) {
      const row = reread[0] as Record<string, unknown>;
      cachedVapid = {
        publicKey: String(row.public_key),
        privateKey: String(row.private_key),
        subject: String(row.subject || DEFAULT_SUBJECT),
      };
      return cachedVapid;
    }
  }

  const local = readJsonFile<Partial<VapidKeys> | null>(PUSH_CONFIG_FILE, null);
  if (local?.publicKey && local?.privateKey) {
    cachedVapid = {
      publicKey: local.publicKey,
      privateKey: local.privateKey,
      subject: local.subject || envSubject,
    };
    return cachedVapid;
  }

  const generated = webpush.generateVAPIDKeys();
  const created: VapidKeys = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject: envSubject,
  };
  writeJsonFile(PUSH_CONFIG_FILE, created);
  cachedVapid = created;
  return created;
}

export async function getVapidPublicKey(): Promise<string> {
  const keys = await getVapidKeys();
  return keys.publicKey;
}

function rowToSubscription(row: Record<string, unknown>): StoredPushSubscription {
  return {
    id: String(row.id || ''),
    userId: String(row.user_id || ''),
    userEmail: String(row.user_email || '').toLowerCase(),
    appId: String(row.app_id || 'erp'),
    endpoint: String(row.endpoint || ''),
    p256dh: String(row.p256dh || ''),
    auth: String(row.auth || ''),
    label: String(row.label || 'ERP Device'),
    platform: String(row.platform || 'unknown'),
    userAgent: String(row.user_agent || ''),
    createdAt: row.created_at
      ? new Date(String(row.created_at)).toISOString()
      : new Date().toISOString(),
    lastSentAt: row.last_sent_at ? new Date(String(row.last_sent_at)).toISOString() : null,
  };
}

function redactSubscription(sub: StoredPushSubscription): RedactedPushSubscription {
  return {
    id: sub.id,
    endpoint: sub.endpoint,
    label: sub.label,
    platform: sub.platform,
    createdAt: sub.createdAt,
    lastSentAt: sub.lastSentAt,
  };
}

export async function listUserPushSubscriptions(
  userId: string,
  appId = 'erp'
): Promise<RedactedPushSubscription[]> {
  if (await ensurePushTables()) {
    const sql = neon(getAuthDbUrl(), { fetchOptions: { cache: 'no-store' } });
    const rows = await sql`
      SELECT id, user_id, user_email, app_id, endpoint, p256dh, auth, label, platform, user_agent, created_at, last_sent_at
      FROM public.portal_push_subscriptions
      WHERE user_id = ${userId} AND app_id = ${appId}
      ORDER BY created_at DESC
      LIMIT 50
    `;
    return (Array.isArray(rows) ? rows : []).map((r) =>
      redactSubscription(rowToSubscription(r as Record<string, unknown>))
    );
  }
  return readJsonFile<StoredPushSubscription[]>(PUSH_SUBS_FILE, [])
    .filter((s) => s.userId === userId && s.appId === appId)
    .map(redactSubscription);
}

export async function savePushSubscription(input: {
  userId: string;
  userEmail: string;
  appId?: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  label?: string;
  platform?: string;
  userAgent?: string;
}): Promise<RedactedPushSubscription> {
  const id = crypto.createHash('sha256').update(input.endpoint).digest('base64url').slice(0, 24);
  const appId = (input.appId || 'erp').trim().toLowerCase() || 'erp';
  const userEmail = input.userEmail.trim().toLowerCase();
  const label = (input.label || 'ERP Device').trim().slice(0, 80) || 'ERP Device';
  const platform = (input.platform || 'unknown').trim().slice(0, 32) || 'unknown';
  const userAgent = (input.userAgent || '').trim().slice(0, 300);
  const nowIso = new Date().toISOString();

  if (await ensurePushTables()) {
    const sql = neon(getAuthDbUrl(), { fetchOptions: { cache: 'no-store' } });
    const rows = await sql`
      INSERT INTO public.portal_push_subscriptions (id, user_id, user_email, app_id, endpoint, p256dh, auth, label, platform, user_agent)
      VALUES (${id}, ${input.userId}, ${userEmail}, ${appId}, ${input.endpoint}, ${input.p256dh}, ${input.auth}, ${label}, ${platform}, ${userAgent})
      ON CONFLICT (endpoint) DO UPDATE SET
        user_id = EXCLUDED.user_id,
        user_email = EXCLUDED.user_email,
        app_id = EXCLUDED.app_id,
        p256dh = EXCLUDED.p256dh,
        auth = EXCLUDED.auth,
        label = EXCLUDED.label,
        platform = EXCLUDED.platform,
        user_agent = EXCLUDED.user_agent
      RETURNING id, user_id, user_email, app_id, endpoint, p256dh, auth, label, platform, user_agent, created_at, last_sent_at
    `;
    if (Array.isArray(rows) && rows.length > 0) {
      return redactSubscription(rowToSubscription(rows[0] as Record<string, unknown>));
    }
  }

  const list = readJsonFile<StoredPushSubscription[]>(PUSH_SUBS_FILE, []);
  const filtered = list.filter((s) => s.endpoint !== input.endpoint);
  const created: StoredPushSubscription = {
    id,
    userId: input.userId,
    userEmail,
    appId,
    endpoint: input.endpoint,
    p256dh: input.p256dh,
    auth: input.auth,
    label,
    platform,
    userAgent,
    createdAt: nowIso,
    lastSentAt: null,
  };
  writeJsonFile(PUSH_SUBS_FILE, [created, ...filtered].slice(0, 100));
  return redactSubscription(created);
}

export async function deletePushSubscription(
  idOrEndpoint: string,
  userId?: string
): Promise<boolean> {
  if (!idOrEndpoint) return false;
  if (await ensurePushTables()) {
    const sql = neon(getAuthDbUrl(), { fetchOptions: { cache: 'no-store' } });
    const rows = userId
      ? await sql`DELETE FROM public.portal_push_subscriptions WHERE (id = ${idOrEndpoint} OR endpoint = ${idOrEndpoint}) AND user_id = ${userId} RETURNING id`
      : await sql`DELETE FROM public.portal_push_subscriptions WHERE id = ${idOrEndpoint} OR endpoint = ${idOrEndpoint} RETURNING id`;
    return Array.isArray(rows) && rows.length > 0;
  }
  const list = readJsonFile<StoredPushSubscription[]>(PUSH_SUBS_FILE, []);
  const next = list.filter(
    (s) =>
      !((s.id === idOrEndpoint || s.endpoint === idOrEndpoint) && (!userId || s.userId === userId))
  );
  if (next.length === list.length) return false;
  writeJsonFile(PUSH_SUBS_FILE, next);
  return true;
}

async function markSubscriptionSent(id: string): Promise<void> {
  if (await ensurePushTables()) {
    const sql = neon(getAuthDbUrl(), { fetchOptions: { cache: 'no-store' } });
    await sql`UPDATE public.portal_push_subscriptions SET last_sent_at = NOW() WHERE id = ${id}`;
    return;
  }
  const list = readJsonFile<StoredPushSubscription[]>(PUSH_SUBS_FILE, []);
  const nowIso = new Date().toISOString();
  writeJsonFile(
    PUSH_SUBS_FILE,
    list.map((s) => (s.id === id ? { ...s, lastSentAt: nowIso } : s))
  );
}

async function dispatchToSubscriptions(
  subs: StoredPushSubscription[],
  payload: PushPayload
): Promise<PushDeliverySummary> {
  if (subs.length === 0) {
    return { sent: 0, failed: 0, pruned: 0, total: 0, errors: [] };
  }

  const vapid = await getVapidKeys();
  const bodyStr = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || '/',
    tag: payload.tag || 'arielmc-erp-alert',
    ...(typeof payload.badgeCount === 'number' ? { badgeCount: payload.badgeCount } : {}),
  });

  let sent = 0;
  let failed = 0;
  let pruned = 0;
  const errors: string[] = [];

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          bodyStr,
          {
            TTL: 3600,
            urgency: 'high',
            vapidDetails: {
              subject: vapid.subject,
              publicKey: vapid.publicKey,
              privateKey: vapid.privateKey,
            },
          }
        );
        sent += 1;
        await markSubscriptionSent(sub.id).catch(() => {});
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          pruned += 1;
          await deletePushSubscription(sub.id).catch(() => {});
        } else {
          failed += 1;
          errors.push(`${sub.label}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    })
  );

  return { sent, failed, pruned, total: subs.length, errors };
}

export async function sendPushToUserEmail(
  email: string,
  appId: string,
  payload: PushPayload
): Promise<PushDeliverySummary> {
  const normEmail = email.trim().toLowerCase();
  if (!normEmail) return { sent: 0, failed: 0, pruned: 0, total: 0, errors: [] };
  if (await ensurePushTables()) {
    const sql = neon(getAuthDbUrl(), { fetchOptions: { cache: 'no-store' } });
    const rows = await sql`
      SELECT id, user_id, user_email, app_id, endpoint, p256dh, auth, label, platform, user_agent, created_at, last_sent_at
      FROM public.portal_push_subscriptions
      WHERE LOWER(user_email) = ${normEmail} AND app_id = ${appId}
      ORDER BY created_at DESC
      LIMIT 30
    `;
    const subs = (Array.isArray(rows) ? rows : []).map((r) =>
      rowToSubscription(r as Record<string, unknown>)
    );
    return dispatchToSubscriptions(subs, payload);
  }
  const subs = readJsonFile<StoredPushSubscription[]>(PUSH_SUBS_FILE, []).filter(
    (s) => s.userEmail === normEmail && s.appId === appId
  );
  return dispatchToSubscriptions(subs, payload);
}

export async function sendPushToAllAppDevices(
  appId: string,
  payload: PushPayload
): Promise<PushDeliverySummary> {
  if (await ensurePushTables()) {
    const sql = neon(getAuthDbUrl(), { fetchOptions: { cache: 'no-store' } });
    const rows = await sql`
      SELECT id, user_id, user_email, app_id, endpoint, p256dh, auth, label, platform, user_agent, created_at, last_sent_at
      FROM public.portal_push_subscriptions
      WHERE app_id = ${appId}
      ORDER BY created_at DESC
      LIMIT 100
    `;
    const subs = (Array.isArray(rows) ? rows : []).map((r) =>
      rowToSubscription(r as Record<string, unknown>)
    );
    return dispatchToSubscriptions(subs, payload);
  }
  const subs = readJsonFile<StoredPushSubscription[]>(PUSH_SUBS_FILE, []).filter(
    (s) => s.appId === appId
  );
  return dispatchToSubscriptions(subs, payload);
}
