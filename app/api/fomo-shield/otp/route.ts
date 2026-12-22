import { authenticatedSupabase } from '@/lib/supabase-request';
import { revealShieldOtp } from '@/lib/fomo-shield';

export async function GET(request: Request) {
  const auth = await authenticatedSupabase(request);
  if (!auth) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  const orderId = new URL(request.url).searchParams.get('orderId');
  if (!orderId || !/^[0-9a-f-]{36}$/i.test(orderId)) return Response.json({ error: 'Invalid order.' }, { status: 400 });
  const { data, error } = await auth.db.rpc('fomo_shield_buyer_otp_v1', { p_order: orderId });
  if (error || !data) return Response.json({ error: 'The buyer delivery code is not available yet.' }, { status: 404 });
  try {
    const code = revealShieldOtp(data as { ciphertext: string; iv: string; tag: string });
    return Response.json({ code, state: 'shipment_verified' }, { headers: { 'Cache-Control': 'no-store, private' } });
  } catch {
    return Response.json({ error: 'Delivery-code service is not configured.' }, { status: 503 });
  }
}
