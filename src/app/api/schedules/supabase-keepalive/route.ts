import { handleSchedule } from '@vercel/schedules';

export const dynamic = 'force-dynamic';

/**
 * Private Vercel Schedule handler that runs a lightweight read-only query
 * against Supabase Postgres every 3 days so the Free-tier project never hits
 * the 7-day inactivity auto-pause threshold.
 */
export const POST = handleSchedule(async (metadata) => {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, '');
  const candidateKeys = [
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  ].filter((value): value is string => Boolean(value));

  if (!supabaseUrl || candidateKeys.length === 0) {
    console.warn('[Supabase Keep-Alive] Skipping run: Supabase credentials are not configured.');
    return;
  }

  const endpoint = `${supabaseUrl}/rest/v1/products?select=id&limit=1`;
  let lastFailure = 'Unknown error';

  for (const apiKey of candidateKeys) {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });

    if (response.ok) {
      const rows = (await response.json().catch(() => [])) as unknown[];
      console.log(
        `[Supabase Keep-Alive] OK (${metadata.name} / ${metadata.executionId}) — HTTP ${response.status}, rows=${Array.isArray(rows) ? rows.length : 0}`
      );
      return;
    }

    const body = await response.text().catch(() => '');
    lastFailure = `HTTP ${response.status}${body ? `: ${body.slice(0, 200)}` : ''}`;
  }

  throw new Error(`Supabase keep-alive query failed (${lastFailure})`);
});
