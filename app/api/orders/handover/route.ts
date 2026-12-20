import { createHash, randomBytes } from 'node:crypto';
import { authenticatedSupabase, serviceSupabase } from '@/lib/supabase-request';

export async function POST(request: Request) {
  const auth = await authenticatedSupabase(request);
  if (!auth) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  const service = serviceSupabase();
  if (!service) return Response.json({ error: 'Handover service is not configured.' }, { status: 503 });
  let input: { action?: unknown; orderId?: unknown; token?: unknown; bagCode?: unknown };
  try { input = await request.json(); } catch { return Response.json({ error: 'Invalid JSON.' }, { status: 400 }); }
  if (typeof input.orderId !== 'string' || !/^[0-9a-f-]{36}$/i.test(input.orderId)) {
    return Response.json({ error: 'Invalid order.' }, { status: 400 });
  }
  if (input.action === 'issue') {
    const token = randomBytes(32).toString('base64url');
    const bagCode = '#FD-' + randomBytes(3).toString('hex').slice(0, 4).toUpperCase();
    const hash = createHash('sha256').update(token).digest('hex');
    const { error } = await service.rpc('issue_order_handover_qr_v1', {
      p_order: input.orderId, p_user: auth.user.id, p_hash: hash, p_bag: bagCode,
    });
    if (error) return Response.json({ error: 'This order is not ready to issue a handover code.' }, { status: 409 });
    return Response.json({ token, bagCode }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  }
  if (input.action === 'scan' && typeof input.token === 'string' && input.token.length === 43 &&
      typeof input.bagCode === 'string' && /^#FD-[A-Z0-9]{4}$/.test(input.bagCode)) {
    const hash = createHash('sha256').update(input.token).digest('hex');
    const { error } = await service.rpc('verify_order_handover_qr_v1', {
      p_order: input.orderId, p_user: auth.user.id, p_hash: hash, p_bag: input.bagCode,
    });
    if (error) return Response.json({ error: 'Handover code could not be verified.' }, { status: 409 });
    return Response.json({ verified: true, status: 'completed' }, { headers: { 'Cache-Control': 'no-store' } });
  }
  return Response.json({ error: 'Invalid handover action.' }, { status: 400 });
}
