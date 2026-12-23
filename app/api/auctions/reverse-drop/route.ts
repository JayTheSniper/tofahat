import { createClient } from '@supabase/supabase-js';

function safeDiagnostic(error: unknown) {
  if (!error || typeof error !== 'object') {
    return { code: 'UNKNOWN', message: 'Supabase request failed' };
  }
  const value = error as { code?: unknown; message?: unknown };
  return {
    code: typeof value.code === 'string' ? value.code.slice(0, 40) : 'UNKNOWN',
    message: typeof value.message === 'string'
      ? value.message.replace(/[\r\n\t]+/g, ' ').slice(0, 240)
      : 'Supabase request failed',
  };
}

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.error('[reverse-drop] supabase_config_missing', {
      hasUrl: Boolean(url),
      hasPublicKey: Boolean(key),
    });
    return Response.json({ error: 'Feed unavailable' }, { status: 503 });
  }

  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await db.rpc('reverse_drop_feed_v1');
    if (error) {
      console.error('[reverse-drop] feed_rpc_failed', safeDiagnostic(error));
      return Response.json({ error: 'Feed unavailable' }, { status: 503 });
    }
    return Response.json({ server_now: new Date().toISOString(), auctions: data || [] }, {
      headers: { 'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=59' },
    });
  } catch (error) {
    console.error('[reverse-drop] feed_request_failed', safeDiagnostic(error));
    return Response.json({ error: 'Feed unavailable' }, { status: 503 });
  }
}
