import { authenticatedSupabase } from '@/lib/supabase-request';

export async function GET(request: Request) {
  const auth = await authenticatedSupabase(request);
  if (!auth) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  const { data, error } = await auth.db.rpc('fomo_daily_streak_status_v1');
  if (error || !data) return Response.json({ error: 'Streak status unavailable.' }, { status: 503 });
  return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const auth = await authenticatedSupabase(request);
  if (!auth) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  const { data, error } = await auth.db.rpc('claim_fomo_daily_streak_v1');
  if (error || !data) return Response.json({ error: 'Daily check-in unavailable.' }, { status: 503 });
  return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
}
