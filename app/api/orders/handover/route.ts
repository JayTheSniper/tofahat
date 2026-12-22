import { createHash, randomBytes, randomInt } from 'node:crypto';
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
  const { data: order } = await service.from('orders').select('buyer_id,seller_id').eq('id', input.orderId).maybeSingle();
  if (!order || ![order.buyer_id, order.seller_id].includes(auth.user.id)) {
    return Response.json({ error: 'Order participant required.' }, { status: 403 });
  }
  if (input.action === 'issue') {
    if (order.buyer_id !== auth.user.id) return Response.json({ error: 'The buyer issues the delivery code.' }, { status: 403 });
    const token = randomBytes(32).toString('base64url');
    const bagCode = '#FD-' + randomInt(0, 10000).toString().padStart(4, '0');
    const hash = createHash('sha256').update(token).digest('hex');
    const { error } = await service.rpc('issue_order_handover_qr_v1', {
      p_order: input.orderId, p_user: auth.user.id, p_hash: hash, p_bag: bagCode,
    });
    if (error) return Response.json({ error: 'This order is not ready to issue a handover code.' }, { status: 409 });
    return Response.json({ token, bagCode }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  }
  if (input.action === 'scan' && typeof input.token === 'string' && input.token.length === 43 &&
      typeof input.bagCode === 'string' && /^#FD-[A-Z0-9]{4}$/.test(input.bagCode)) {
    if (order.seller_id !== auth.user.id) return Response.json({ error: 'Only the seller can confirm delivery.' }, { status: 403 });
    const hash = createHash('sha256').update(input.token).digest('hex');
    const { error } = await service.rpc('verify_order_handover_qr_v1', {
      p_order: input.orderId, p_user: auth.user.id, p_hash: hash, p_bag: input.bagCode,
    });
    if (error) return Response.json({ error: 'Handover code could not be verified.' }, { status: 409 });
    return Response.json({ verified: true, status: 'completed' }, { headers: { 'Cache-Control': 'no-store' } });
  }
  return Response.json({ error: 'Invalid handover action.' }, { status: 400 });
}
