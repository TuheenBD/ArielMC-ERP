import { NextRequest, NextResponse } from 'next/server';
import {
  countPasskeys,
  isPasskeyStorageConfigured,
  webauthnContextFromRequest,
} from '@/lib/passkeys';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!isPasskeyStorageConfigured()) {
    return NextResponse.json({ enrolled: false, count: 0 }, { headers: { 'Cache-Control': 'no-store' } });
  }
  try {
    const email = request.nextUrl.searchParams.get('email')?.trim() || undefined;
    const { rpId } = webauthnContextFromRequest(request);
    const total = await countPasskeys(rpId, email ? { email } : undefined);
    return NextResponse.json(
      { enrolled: total > 0, count: total },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json({ enrolled: false, count: 0 }, { headers: { 'Cache-Control': 'no-store' } });
  }
}
