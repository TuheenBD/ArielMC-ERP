import { NextRequest, NextResponse } from 'next/server';
import { neon } from '@neondatabase/serverless';
import { verifySessionFromRequest } from '@/lib/serverAuth';
import { isValidEnterpriseTheme, SHARED_THEME_COOKIE } from '@/lib/sharedTheme';

export const dynamic = 'force-dynamic';

function attachSharedThemeCookie(response: NextResponse, theme: string): void {
  const isProd = process.env.NODE_ENV === 'production';
  response.cookies.set(SHARED_THEME_COOKIE, theme, {
    httpOnly: false,
    path: '/',
    maxAge: 31_536_000,
    sameSite: 'lax',
    secure: isProd,
    ...(isProd ? { domain: '.arielmc.com' } : {}),
  });
}

export async function GET(request: NextRequest) {
  const check = await verifySessionFromRequest(request, 'erp');
  if (!check.authenticated) {
    return NextResponse.json(
      { ok: false, authenticated: false, error: check.message || 'Authentication required.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  const theme = isValidEnterpriseTheme(check.user.preferredTheme)
    ? check.user.preferredTheme
    : 'crm-green';
  const res = NextResponse.json(
    { ok: true, authenticated: true, theme },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
  attachSharedThemeCookie(res, theme);
  return res;
}

async function handleUpdateTheme(request: NextRequest) {
  const check = await verifySessionFromRequest(request, 'erp');
  if (!check.authenticated) {
    return NextResponse.json(
      { ok: false, error: check.message || 'Authentication required.' },
      { status: 401 }
    );
  }

  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
  }

  const candidate = typeof body.theme === 'string' ? body.theme.trim() : '';
  if (!isValidEnterpriseTheme(candidate)) {
    return NextResponse.json(
      { ok: false, error: 'Unsupported enterprise color palette.' },
      { status: 400 }
    );
  }

  const authDbUrl = (process.env.AUTH_DATABASE_URL || '').trim();
  if (!authDbUrl) {
    const res = NextResponse.json({ ok: true, theme: candidate });
    attachSharedThemeCookie(res, candidate);
    return res;
  }

  try {
    const sql = neon(authDbUrl, { fetchOptions: { cache: 'no-store' } });
    await sql`
      UPDATE "user"
      SET "preferredTheme" = ${candidate}, "updatedAt" = NOW()
      WHERE id = ${check.user.id}
    `;
    const res = NextResponse.json(
      { ok: true, theme: candidate },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
    attachSharedThemeCookie(res, candidate);
    return res;
  } catch (err) {
    console.error('[api/auth/theme] update failed:', err);
    return NextResponse.json(
      { ok: false, error: 'Unable to save color palette preference.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return handleUpdateTheme(request);
}

export async function PATCH(request: NextRequest) {
  return handleUpdateTheme(request);
}
