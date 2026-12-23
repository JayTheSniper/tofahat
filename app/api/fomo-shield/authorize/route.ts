import { randomUUID } from 'node:crypto';
import { authenticatedSupabase, serviceSupabase } from '@/lib/supabase-request';
import { stripeRequest } from '@/lib/fomo-shield';

export async function POST(request: Request) {
  const auth = await authenticatedSupabase(request);
  if (!auth) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  const service = serviceSupabase();
  if (!service) return Response.json({ error: 'Payment authorization is not configured.' }, { status: 503 });
  let body: { orderId?: unknown; provider?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: 'Invalid JSON.' }, { status: 400 }); }
  if (typeof body.orderId !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.orderId)) return Response.json({ error: 'Invalid order.' }, { status: 400 });

  const { data: order } = await service.from('orders').select('id,buyer_id,seller_id,listing_id,buyer_total_due_piasters,order_status,payment_status')
    .eq('id', body.orderId).maybeSingle();
  if (!order) return Response.json({ error: 'Order not found.' }, { status: 404 });
  if (order.buyer_id !== auth.user.id) return Response.json({ error: 'Only the buyer can authorize payment.' }, { status: 403 });
  if (order.order_status !== 'awaiting_payment' || order.payment_status === 'paid') return Response.json({ error: 'This order is not awaiting payment.' }, { status: 409 });
  const { data: listingRow } = await service.from('listings').select('title,currency').eq('id', String(order.listing_id)).maybeSingle();
  const listing = listingRow as { title?: string | null; currency?: string | null } | null;
  if (!listing) return Response.json({ error: 'Listing unavailable.' }, { status: 404 });
  const currency = String(listing.currency || 'EGP').toUpperCase();
  if (!['EGP', 'SAR'].includes(currency)) return Response.json({ error: 'FomoDeal Shield supports EGP and SAR orders.' }, { status: 409 });
  const amount = Number(order.buyer_total_due_piasters);
  if (!Number.isSafeInteger(amount) || amount < 100 || amount > 50_000_000) return Response.json({ error: 'Order amount is outside the supported authorization range.' }, { status: 409 });

  const provider = body.provider === 'sandbox' ? 'sandbox' : 'stripe';
  const { data: holdValue, error: holdError } = await auth.db.rpc('fomo_shield_start_hold_v1', {
    p_order: body.orderId, p_provider: provider, p_idempotency: randomUUID(),
  });
  const hold = holdValue as { hold_id?: string } | null;
  if (holdError || !hold?.hold_id) return Response.json({ error: 'Could not prepare the authorization hold. Apply the FomoDeal Shield migration and check the order state.' }, { status: 409 });

  if (provider === 'sandbox') {
    if (process.env.FOMO_SHIELD_SANDBOX !== 'true') return Response.json({ error: 'Sandbox mode is disabled. Configure a payment provider.' }, { status: 503 });
    const reference = `sandbox_${body.orderId}`;
    const { error } = await service.rpc('fomo_shield_mark_authorized_v1', { p_order: body.orderId, p_reference: reference, p_account: null });
    if (error) return Response.json({ error: 'Could not create the sandbox hold.' }, { status: 503 });
    return Response.json({ provider: 'sandbox', state: 'authorized_hold', orderId: body.orderId, expiresInHours: 24,
      message: 'Simulation only. No funds were authorized or transferred.' }, { headers: { 'Cache-Control': 'no-store' } });
  }

  const { data: merchantRow } = await service.from('merchant_accounts').select('stripe_connect_account_id').eq('owner_id', String(order.seller_id)).maybeSingle();
  const merchant = merchantRow as { stripe_connect_account_id?: string | null } | null;
  const connectedAccount = typeof merchant?.stripe_connect_account_id === 'string' ? merchant.stripe_connect_account_id : '';
  if (!process.env.STRIPE_SECRET_KEY || !/^acct_[A-Za-z0-9]+$/.test(connectedAccount)) {
    return Response.json({ error: 'Stripe authorization requires a configured Stripe key and an eligible connected seller account.' }, { status: 503 });
  }
  const origin = process.env.NEXT_PUBLIC_SITE_URL || 'https://fomodeal.com';
  const form = new URLSearchParams({
    mode: 'payment',
    success_url: `${origin}/wallet?shield=return&order=${encodeURIComponent(body.orderId)}`,
    cancel_url: `${origin}/wallet?shield=cancelled&order=${encodeURIComponent(body.orderId)}`,
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': currency.toLowerCase(),
    'line_items[0][price_data][unit_amount]': String(amount),
    'line_items[0][price_data][product_data][name]': String(listing.title || 'FomoDeal order').slice(0, 100),
    'payment_intent_data[capture_method]': 'manual',
    'payment_intent_data[metadata][order_id]': body.orderId,
    'metadata[order_id]': body.orderId,
  });
  try {
    const session = await stripeRequest('/checkout/sessions', form, connectedAccount, `fomo-shield-${hold.hold_id}`);
    if (!session.url) throw new Error('Stripe did not return a checkout URL.');
    return Response.json({ provider: 'stripe', state: 'pending', checkoutUrl: session.url, orderId: body.orderId }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Fomo Shield Stripe checkout failed', { orderId: body.orderId, reason: error instanceof Error ? error.message.slice(0, 180) : 'unknown' });
    return Response.json({ error: 'The payment provider could not start the authorization. No payment was captured.' }, { status: 502 });
  }
}
