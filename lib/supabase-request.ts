import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

type DbSchema = {
  Tables: Record<string, { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown>; Relationships: [] }>;
  Views: Record<string, never>;
  Functions: Record<string, { Args: Record<string, unknown>; Returns: unknown }>;
  Enums: Record<string, never>;
  CompositeTypes: Record<string, never>;
};
type RequestDb = SupabaseClient<{ public: DbSchema; __InternalSupabase: { PostgrestVersion: '12' } }, 'public'>;

export async function authenticatedSupabase(request: Request): Promise<{
  db: RequestDb;
  user: User;
} | null> {
  const match = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!match || !url || !key) return null;
  const token = match[1];
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  }) as RequestDb;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return null;
  return { db, user: data.user };
}

export function serviceSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) as RequestDb;
}
