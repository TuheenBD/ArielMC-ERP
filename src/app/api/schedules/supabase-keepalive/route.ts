import { handleSchedule } from '@vercel/schedules';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

/**
 * Private Vercel Schedule handler that runs a lightweight read-only query
 * against Supabase Postgres every 3 days so the Free-tier project never hits
 * the 7-day inactivity auto-pause threshold.
 */
export const POST = handleSchedule(async (metadata) => {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!supabaseUrl || !supabaseKey) {
    console.warn('[Supabase Keep-Alive] Skipping run: Supabase credentials are not configured.');
    return;
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { count, error } = await supabase
    .from('products')
    .select('id', { count: 'exact', head: true })
    .limit(1);

  if (error) {
    throw new Error(`Supabase keep-alive query failed: ${error.message}`);
  }

  console.log(
    `[Supabase Keep-Alive] OK (${metadata.name} / ${metadata.executionId}) — products count=${count ?? 0}`
  );
});
