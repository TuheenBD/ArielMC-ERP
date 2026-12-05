import { NextRequest, NextResponse } from 'next/server';
import {
  requireApiAuth,
  listEnterpriseProfiles,
  updateEnterpriseProfileDecision,
} from '@/lib/serverAuth';
import { CORE_OPERATORS, coreOperatorToEnterpriseUser } from '@/lib/operatorRoster';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function mergedProfiles() {
  const dbUsers = await listEnterpriseProfiles();
  const seenEmails = new Set(dbUsers.map((u) => u.email.toLowerCase()));
  const fallbackOps = CORE_OPERATORS.filter(
    (op) => !seenEmails.has(op.email.toLowerCase())
  ).map(coreOperatorToEnterpriseUser);
  return [...dbUsers, ...fallbackOps];
}

export async function GET(request: NextRequest) {
  const auth = await requireApiAuth(request, 'erp', { requireSuperAdmin: true });
  if (!auth.ok) return auth.response;

  const users = await mergedProfiles();
  return NextResponse.json({ ok: true, users });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth(request, 'erp', { requireSuperAdmin: true });
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const result = await updateEnterpriseProfileDecision(auth.user, {
      action: body?.action,
      targetUserId: String(body?.targetUserId || ''),
      role: body?.role,
      allowedApps: body?.allowedApps,
      entityAccess: body?.entityAccess,
    });
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error }, { status: result.statusCode });
    }
    const users = await mergedProfiles();
    return NextResponse.json({ ok: true, users });
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid admin request.' }, { status: 400 });
  }
}
