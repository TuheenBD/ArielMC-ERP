import { NextRequest, NextResponse } from 'next/server';
import { verifySessionFromRequest, verifySyncSecretOrSuperAdmin } from '@/lib/serverAuth';

const PUBLIC_API_PREFIXES = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/logout',
  '/api/auth/me',
  '/api/auth/refresh',
  '/api/auth/mfa/verify',
  '/api/auth/passkey/status',
  '/api/auth/passkey/login',
];

const WEBHOOK_OR_CRON_PREFIXES = [
  '/api/crm/sync',
  '/api/orders/webhook',
  '/api/email/webhook',
  '/api/schedules/',
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/images') ||
    pathname.startsWith('/icons') ||
    pathname.startsWith('/logos') ||
    pathname.startsWith('/shared-assets') ||
    pathname === '/favicon.ico' ||
    pathname === '/icon.png' ||
    pathname === '/apple-icon.png' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/sw.js' ||
    pathname === '/robots.txt'
  ) {
    return NextResponse.next();
  }

  if (PUBLIC_API_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))) {
    return NextResponse.next();
  }

  // Webhook/sync/cron routes verify their own secret or Vercel signature (or Super Admin session)
  if (WEBHOOK_OR_CRON_PREFIXES.some((p) => pathname.startsWith(p))) {
    if (
      pathname.startsWith('/api/schedules/') ||
      pathname.startsWith('/api/orders/webhook') ||
      pathname.startsWith('/api/email/webhook')
    ) {
      return NextResponse.next();
    }
    const allowed = await verifySyncSecretOrSuperAdmin(request, 'erp');
    if (!allowed) {
      return NextResponse.json({ ok: false, error: 'Unauthorized sync request.' }, { status: 401 });
    }
    return NextResponse.next();
  }

  // All other /api/* routes strictly require an approved session
  if (pathname.startsWith('/api/')) {
    const check = await verifySessionFromRequest(request, 'erp');
    if (!check.authenticated) {
      return NextResponse.json(
        { ok: false, status: check.status, error: check.message },
        { status: check.status === 'UNAUTHENTICATED' || check.status === 'MFA_REQUIRED' ? 401 : 403 }
      );
    }
    return NextResponse.next();
  }

  const check = await verifySessionFromRequest(request, 'erp');

  // Dedicated login route: redirect already-signed-in users to /
  if (pathname === '/login') {
    if (check.authenticated) {
      return NextResponse.redirect(new URL('/', request.url));
    }
    return NextResponse.next();
  }

  // Server-side gate on ALL direct page access (including /): redirect unauthenticated visitors to /login
  if (!check.authenticated) {
    const loginUrl = new URL('/login', request.url);
    if (pathname !== '/') {
      loginUrl.searchParams.set('next', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
