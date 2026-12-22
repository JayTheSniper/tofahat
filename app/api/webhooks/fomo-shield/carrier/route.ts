import { serviceSupabase } from '@/lib/supabase-request';
import { verifyCarrierSignature } from '@/lib/fomo-shield';

type ShippedEvent = {
  eventId?: unknown;
  orderId?: unknown;
  paymentIntentId?: unknown;
  trackingId?: unknown;
  status?: unknown;
};

export async function POST(request: Request) {
  const secret = process.env.FOMO_SHIELD_CARRIER_WEBHOOK_SECRET;
  const signature = request.headers.get('x-fomo-carrier-signature') || '';
  if (!secret) return Response.json({ error: 'Carrier webhook is not configured.' }, { status: 503 });
  if (!signature) return Response.json({ error: 'Carrier signature is required.' }, { status: 401 });
  const raw = await request.text();
  if (raw.length > 16_384) return Response.json({ error: 'Carrier event is too large.' }, { status: 413 });
  if (!verifyCarrierSignature(raw, signature, secret)) return Response.json({ error: 'Invalid carrier signature.' }, { status: 401 });

  let event: ShippedEvent;
  try { event = JSON.parse(raw) as ShippedEvent; } catch { return Response.json({ error: 'Invalid carrier event.' }, { status: 400 }); }
  if (typeof event.eventId !== 'string' || !event.eventId || event.eventId.length > 200 ||
      typeof event.orderId !== 'string' || !/^[0-9a-f-]{36}$/i.test(event.orderId) ||
      typeof event.paymentIntentId !== 'string' || !/^pi_[A-Za-z0-9]+$/.test(event.paymentIntentId) ||
      typeof event.trackingId !== 'string' || !event.trackingId.trim() || event.trackingId.length > 200 ||
      !['shipped', 'in_transit'].includes(String(event.status))) {
    return Response.json({ error: 'A signed shipped event with order, authorization, and tracking references is required.' }, { status: 400 });
  }
  const db = serviceSupabase();
  if (!db) return Response.json({ error: 'Shipment service is unavailable.' }, { status: 503 });
  const { data, error } = await db.rpc('fomo_shield_carrier_shipped_v1', {
    p_event_id: event.eventId,
    p_order: event.orderId,
    p_reference: event.paymentIntentId,
    p_tracking_id: event.trackingId.trim(),
  });
  if (error || !data) {
    console.error('Fomo Shield rejected carrier shipment event', { orderId: event.orderId, eventId: event.eventId });
    return Response.json({ error: 'Shipment event could not be matched to verified order evidence.' }, { status: 409 });
  }
  return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
}
