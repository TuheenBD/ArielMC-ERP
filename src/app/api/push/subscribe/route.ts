import { NextRequest, NextResponse } from 'next/server';
import { verifySessionFromRequest } from '@/lib/serverAuth';
import { deletePushSubscription, savePushSubscription } from '@/lib/web-push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VALID_PLATFORMS = new Set(['ios', 'android', 'desktop', 'unknown']);

export async function POST(request: NextRequest) {
  const session = await verifySessionFromRequest(request, 'erp');
  if (!session.authenticated) {
    return NextResponse.json({ ok: false, error: 'Authentication required.' }, { status: 401 });
  }

  let body: {
    endpoint?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown };
    label?: unknown;
    platform?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid push payload.' }, { status: 400 });
  }

  const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';
  const p256dh = typeof body?.keys?.p256dh === 'string' ? body.keys.p256dh.trim() : '';
  const authSecret = typeof body?.keys?.auth === 'string' ? body.keys.auth.trim() : '';

  let validEndpoint = false;
  try {
    const parsed = new URL(endpoint);
    validEndpoint =
      (parsed.protocol === 'https:' || parsed.hostname === 'localhost') &&
      endpoint.length <= 2048;
  } catch {
    validEndpoint = false;
  }

  if (
    !validEndpoint ||
    p256dh.length < 10 ||
    p256dh.length > 512 ||
    authSecret.length < 10 ||
    authSecret.length > 512
  ) {
    return NextResponse.json(
      { ok: false, error: 'Invalid push subscription endpoint or key material.' },
      { status: 400 }
    );
  }

  const rawPlatform =
    typeof body?.platform === 'string' ? body.platform.trim().toLowerCase() : 'unknown';
  const platform = VALID_PLATFORMS.has(rawPlatform) ? rawPlatform : 'unknown';
  const label = typeof body?.label === 'string' ? body.label.trim().slice(0, 80) : undefined;

  try {
    const subscription = await savePushSubscription({
      userId: session.user.id,
      userEmail: session.user.email,
      appId: 'erp',
      endpoint,
      p256dh,
      auth: authSecret,
      label,
      platform,
      userAgent: request.headers.get('user-agent') || '',
    });
    return NextResponse.json({ ok: true, subscription });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to save push subscription.',
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const session = await verifySessionFromRequest(request, 'erp');
  if (!session.authenticated) {
    return NextResponse.json({ ok: false, error: 'Authentication required.' }, { status: 401 });
  }

  const raw = (await request.json().catch(() => null)) as {
    id?: unknown;
    endpoint?: unknown;
  } | null;
  const target =
    typeof raw?.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : typeof raw?.endpoint === 'string' && raw.endpoint.trim()
        ? raw.endpoint.trim()
        : '';

  if (!target || target.length > 2048) {
    return NextResponse.json({ ok: false, error: 'Missing id or endpoint.' }, { status: 400 });
  }

  try {
    const deleted = await deletePushSubscription(target, session.user.id);
    return NextResponse.json({ ok: true, deleted });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to remove push subscription.',
      },
      { status: 500 }
    );
  }
}
