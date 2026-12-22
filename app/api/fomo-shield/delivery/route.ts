import { createHash } from 'node:crypto';
import { authenticatedSupabase, serviceSupabase } from '@/lib/supabase-request';
import { stripeRequest } from '@/lib/fomo-shield';

export async function POST(request: Request) {
  const auth = await authenticatedSupabase(request);
  if (!auth) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  const db = serviceSupabase();
  if (!db) return Response.json({ error: 'Delivery confirmation is not configured.' }, { status: 503 });
  let body: { orderId?: unknown; code?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: 'Invalid JSON.' }, { status: 400 }); }
  if (typeof body.orderId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.orderId) || typeof body.code !== 'string' || !/^\d{4}$/.test(body.code)) {
    return Response.json({ error: 'Enter the four-digit delivery code.' }, { status: 400 });
  }
  const { data: order } = await db.from('orders').select('seller_id,listing_id,fomo_shield_state').eq('id', body.orderId).maybeSingle();
  if (!order) return Response.json({ error: 'Order not found.' }, { status: 404 });
  if (order.seller_id !== auth.user.id) return Response.json({ error: 'Only the seller can confirm the buyer code.' }, { status: 403 });
  if (order.fomo_shield_state === 'captured') return Response.json({ state: 'captured', idempotent: true });
  const hash = createHash('sha256').update(body.code).digest('hex');
  const { data: checked, error: checkError } = await db.rpc('fomo_shield_check_delivery_v1', { p_order: body.orderId, p_otp_hash: hash });
  if (checkError || !checked) return Response.json({ error: 'The delivery code is unavailable or this shipment is not verified.' }, { status: 409 });
  const result = checked as { matched?: boolean; locked?: boolean; provider?: string; provider_reference?: string; provider_account_id?: string | null };
  if (!result.matched) return Response.json({ error: result.locked ? 'Too many attempts. Contact FomoDeal support.' : 'Delivery code did not match.' }, { status: result.locked ? 429 : 422 });
  if (result.provider === 'stripe') {
    if (!result.provider_reference || !result.provider_account_id || !process.env.STRIPE_SECRET_KEY) {
      return Response.json({ error: 'The Stripe authorization reference is unavailable; no funds were captured.' }, { status: 503 });
    }
    try {
      const captured = await stripeRequest(`/payment_intents/${encodeURIComponent(result.provider_reference)}/capture`, new URLSearchParams(), result.provider_account_id, `fomo-shield-capture-${body.orderId}`);
      if (captured.status !== 'succeeded') return Response.json({ error: 'The payment provider did not complete capture.' }, { status: 502 });
    } catch (error) {
      console.error('Fomo Shield capture failed', { orderId: body.orderId, reason: error instanceof Error ? error.message.slice(0, 180) : 'unknown' });
      return Response.json({ error: 'Payment capture failed. The hold remains with the payment provider.' }, { status: 502 });
    }
  } else if (result.provider !== 'sandbox' || process.env.FOMO_SHIELD_SANDBOX !== 'true') {
    return Response.json({ error: 'This hold provider is not configured for capture.' }, { status: 503 });
  }
  const { error } = await db.rpc('fomo_shield_record_capture_v1', { p_order: body.orderId });
  if (error) return Response.json({ error: 'The provider capture succeeded but the order record needs reconciliation.' }, { status: 503 });
  return Response.json({ state: 'captured', provider: result.provider, message: result.provider === 'sandbox' ? 'Simulation complete; no money moved.' : 'Delivery confirmed and provider capture recorded.' }, { headers: { 'Cache-Control': 'no-store' } });
}
