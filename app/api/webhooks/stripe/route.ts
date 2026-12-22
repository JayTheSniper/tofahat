import { serviceSupabase } from '@/lib/supabase-request';
import { verifyStripeSignature } from '@/lib/fomo-shield';

type PaymentIntentEvent = { id?: string; status?: string; amount?: number; amount_capturable?: number; currency?: string; metadata?: { order_id?: string } };
type StripeEvent = { id?: string; type?: string; account?: string; data?: { object?: PaymentIntentEvent } };

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get('stripe-signature') || '';
  if (!secret || !signature) return Response.json({ error: 'Stripe webhook is not configured.' }, { status: 503 });
  const raw = await request.text();
  if (!verifyStripeSignature(raw, signature, secret)) return Response.json({ error: 'Invalid webhook signature.' }, { status: 400 });
  let event: StripeEvent;
  try { event = JSON.parse(raw) as StripeEvent; } catch { return Response.json({ error: 'Invalid event.' }, { status: 400 }); }
  if (event.type !== 'payment_intent.amount_capturable_updated') return Response.json({ received: true });
  const intent = event.data?.object;
  const orderId = intent?.metadata?.order_id;
  if (!intent?.id || intent.status !== 'requires_capture' || !/^acct_[A-Za-z0-9]+$/.test(event.account || '') ||
      typeof orderId !== 'string' || !/^[0-9a-f-]{36}$/i.test(orderId)) return Response.json({ error: 'Authorization event is incomplete.' }, { status: 400 });
  const db = serviceSupabase();
  if (!db) return Response.json({ error: 'Payment service is unavailable.' }, { status: 503 });
  const { data: order } = await db.from('orders').select('id,seller_id,listing_id,buyer_total_due_piasters,payment_status').eq('id', orderId).maybeSingle();
  if (!order) return Response.json({ error: 'Order not found.' }, { status: 404 });
  const { data: merchantRow } = await db.from('merchant_accounts').select('stripe_connect_account_id').eq('owner_id', String(order.seller_id)).maybeSingle();
  const { data: listingRow } = await db.from('listings').select('currency').eq('id', String(order.listing_id)).maybeSingle();
  const merchant = merchantRow as { stripe_connect_account_id?: string | null } | null;
  const listing = listingRow as { currency?: string | null } | null;
  const expectedCurrency = String(listing?.currency || 'EGP').toLowerCase();
  if (merchant?.stripe_connect_account_id !== event.account || Number(intent.amount) !== Number(order.buyer_total_due_piasters) ||
      Number(intent.amount_capturable) !== Number(order.buyer_total_due_piasters) || intent.currency !== expectedCurrency) {
    console.error('Fomo Shield rejected mismatched Stripe authorization', { orderId, intentId: intent.id });
    return Response.json({ error: 'Authorization did not match the order.' }, { status: 409 });
  }
  const { error } = await db.rpc('fomo_shield_mark_authorized_v1', { p_order: orderId, p_reference: intent.id, p_account: event.account });
  if (error && order.payment_status !== 'authorized_hold') {
    console.error('Fomo Shield could not record Stripe authorization', { orderId, intentId: intent.id });
    return Response.json({ error: 'Authorization state could not be recorded.' }, { status: 503 });
  }
  return Response.json({ received: true }, { headers: { 'Cache-Control': 'no-store' } });
}
