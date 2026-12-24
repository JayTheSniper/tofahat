import { authenticatedSupabase, serviceSupabase } from '@/lib/supabase-request';

const connectorPlatforms = ['salla', 'zid', 'shopify', 'tradeling'] as const;
type ConnectorPlatform = typeof connectorPlatforms[number];

function noStore(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function updateMetadata(userId: string, metadata: Record<string, unknown>) {
  const admin = serviceSupabase();
  if (!admin) return false;
  const { error } = await admin.auth.admin.updateUserById(userId, { user_metadata: metadata });
  return !error;
}

export async function GET(request: Request) {
  const auth = await authenticatedSupabase(request);
  if (!auth) return noStore({ error: 'Sign in required.' }, 401);
  const metadata = auth.user.user_metadata || {};
  return noStore({
    proActive: metadata.fomoos_pro_active === true,
    connectorRequest: typeof metadata.fomoos_connector_request === 'string' ? metadata.fomoos_connector_request : null,
  });
}

export async function POST(request: Request) {
  const auth = await authenticatedSupabase(request);
  if (!auth) return noStore({ error: 'Sign in required.' }, 401);
  let body: { action?: unknown; active?: unknown; platform?: unknown };
  try { body = await request.json(); } catch { return noStore({ error: 'Invalid JSON.' }, 400); }

  const metadata = { ...(auth.user.user_metadata || {}) } as Record<string, unknown>;
  if (body.action === 'pro' && typeof body.active === 'boolean') {
    metadata.fomoos_pro_active = body.active;
    metadata.fomoos_pro_updated_at = new Date().toISOString();
    if (!(await updateMetadata(auth.user.id, metadata))) return noStore({ error: 'Pro status could not be saved.' }, 503);
    return noStore({ proActive: body.active });
  }

  if (body.action === 'connector' && typeof body.platform === 'string' && connectorPlatforms.includes(body.platform as ConnectorPlatform)) {
    const platform = body.platform as ConnectorPlatform;
    metadata.fomoos_connector_request = platform;
    metadata.fomoos_connector_requested_at = new Date().toISOString();
    if (!(await updateMetadata(auth.user.id, metadata))) return noStore({ error: 'Connector request could not be saved.' }, 503);
    return noStore({ platform, status: 'oauth_required' }, 202);
  }

  return noStore({ error: 'Unsupported merchant action.' }, 400);
}
