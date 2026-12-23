import { timingSafeEqual } from 'node:crypto';
import { serviceSupabase } from '@/lib/supabase-request';
import { stripeRequest } from '@/lib/fomo-shield';
import { reconcileCommerce } from '@/lib/commerce-revenue';

function authorized(value: string | null, secret: string) {
  const token = value?.match(/^Bearer\s+(.+)$/i)?.[1] || '';
  const a = Buffer.from(token), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !authorized(request.headers.get('authorization'), secret)) return Response.json({ error: 'Unauthorized.' }, { status: 401 });
  const db = serviceSupabase();
  if (!db) return Response.json({ error: 'Payment service is unavailable.' }, { status: 503 });
  const { data, error } = await db.rpc('fomo_shield_list_expired_v1');
  if (error) return Response.json({ error: 'Could not load expired authorizations.' }, { status: 503 });
  const rows = Array.isArray(data) ? data as Array<{ order_id: string; provider: string; provider_reference: string | null; provider_account_id: string | null }> : [];
  let voided = 0, retry = 0;
  for (const row of rows) {
    try {
      if (row.provider === 'stripe') {
        if (!row.provider_reference || !row.provider_account_id) { retry++; continue; }
        const paymentIntent = await stripeRequest(`/payment_intents/${encodeURIComponent(row.provider_reference)}`, undefined, row.provider_account_id);
        if (paymentIntent.status === 'requires_capture') {
          await stripeRequest(`/payment_intents/${encodeURIComponent(row.provider_reference)}/cancel`, new URLSearchParams(), row.provider_account_id, `fomo-shield-expire-${row.order_id}`);
        } else if (paymentIntent.status !== 'canceled') { retry++; continue; }
      } else if (row.provider !== 'sandbox' || process.env.FOMO_SHIELD_SANDBOX !== 'true') { retry++; continue; }
      const result = await db.rpc('fomo_shield_mark_voided_v1', { p_order: row.order_id, p_failed: false });
      if (result.error) retry++; else voided++;
    } catch (error) {
      console.error('Fomo Shield expiry retry required', { orderId: row.order_id, reason: error instanceof Error ? error.message.slice(0, 160) : 'unknown' });
      retry++;
    }
  }
  let commerce:{checked:number;paid:number}|null=null;
  try{commerce=await reconcileCommerce();}catch{console.error('Commerce reconciliation deferred');}
  return Response.json({ scanned: rows.length, voided, retry, commerce }, { headers: { 'Cache-Control': 'no-store' } });
}

export const GET=POST;
