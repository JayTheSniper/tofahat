import { authenticatedSupabase, serviceSupabase } from '@/lib/supabase-request';
import { shieldOtp } from '@/lib/fomo-shield';

export const maxDuration = 30;

type Verification = { matches_listing: boolean; visible_imei_last4: string; seal_intact: boolean; duration_seconds: number; confidence: number; notes: string };
const schema = { type: 'OBJECT', properties: {
  matches_listing: { type: 'BOOLEAN' }, visible_imei_last4: { type: 'STRING' }, seal_intact: { type: 'BOOLEAN' },
  duration_seconds: { type: 'NUMBER' }, confidence: { type: 'NUMBER' }, notes: { type: 'STRING' },
}, required: ['matches_listing', 'visible_imei_last4', 'seal_intact', 'duration_seconds', 'confidence', 'notes'] };

async function verifyVideo(file: File, title: string, imeiLast4: string): Promise<Verification | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const bytes = Buffer.from(await file.arrayBuffer());
  const prompt = `Review this seller-submitted product and packaging video. Product listing title: ${title.slice(0, 120)}. Seller-declared last four serial/IMEI digits: ${imeiLast4}. Return JSON: matches_listing is true only if the product visibly matches the listing; visible_imei_last4 is exactly the four digits you can clearly read, otherwise empty; seal_intact is true only if the package seal is visibly intact; duration_seconds is the video duration you can estimate; confidence is 0..1. Do not infer authenticity or hidden device condition. Return conservative results.`;
  const models = [...new Set([process.env.GEMINI_VISION_MODEL?.trim() || 'gemini-2.5-flash-lite', 'gemini-2.5-flash'].filter(Boolean))];
  for (const model of models) {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { mimeType: file.type, data: bytes.toString('base64') } }] }],
          generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.1 } }),
      });
      if (!response.ok) continue;
      const data = await response.json() as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
      const text = data.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text || '').join('');
      if (!text) continue;
      const value = JSON.parse(text) as Verification;
      if (typeof value.matches_listing === 'boolean' && typeof value.visible_imei_last4 === 'string' &&
          typeof value.seal_intact === 'boolean' && Number.isFinite(value.duration_seconds) && Number.isFinite(value.confidence)) return value;
    } catch { /* Try the configured fallback model. */ }
  }
  return null;
}

export async function POST(request: Request) {
  const auth = await authenticatedSupabase(request);
  if (!auth) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  const db = serviceSupabase();
  if (!db) return Response.json({ error: 'Shipment verification is not configured.' }, { status: 503 });
  let form: FormData;
  try { form = await request.formData(); } catch { return Response.json({ error: 'Invalid shipment evidence.' }, { status: 400 }); }
  const orderId = form.get('orderId'), imeiLast4 = form.get('imeiLast4'), file = form.get('video');
  if (typeof orderId !== 'string' || !/^[0-9a-f-]{36}$/i.test(orderId) || typeof imeiLast4 !== 'string' || !/^\d{4}$/.test(imeiLast4) ||
      !(file instanceof File) || !['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type) || file.size < 1 || file.size > 14 * 1024 * 1024) {
    return Response.json({ error: 'Record a 10-second MP4, WebM, or QuickTime clip up to 14 MB and enter four serial/IMEI digits.' }, { status: 400 });
  }
  const { data: order } = await db.from('orders').select('seller_id,listing_id,payment_status,fomo_shield_state').eq('id', orderId).maybeSingle();
  if (!order || order.seller_id !== auth.user.id) return Response.json({ error: 'Only the order seller can submit the shipment video.' }, { status: 403 });
  if (order.fomo_shield_state !== 'authorized_hold' || order.payment_status !== 'authorized_hold') return Response.json({ error: 'A valid processor authorization is required first.' }, { status: 409 });
  const { data: listingRow } = await db.from('listings').select('title').eq('id', String(order.listing_id)).maybeSingle();
  const listing = listingRow as { title?: string | null } | null;
  const verification = await verifyVideo(file, String(listing?.title || ''), imeiLast4);
  if (!verification) return Response.json({ error: 'Gemini video review is unavailable. No delivery code was issued.' }, { status: 503 });
  const duration = Number(verification.duration_seconds), confidence = Number(verification.confidence);
  if (!verification.matches_listing || !verification.seal_intact || verification.visible_imei_last4 !== imeiLast4 || duration < 7.5 || duration > 12.5 || confidence < 0.75) {
    return Response.json({ error: 'The video did not pass product, visible serial suffix, seal, duration, and confidence checks. Record a clear new clip.' }, { status: 422 });
  }
  let otp: ReturnType<typeof shieldOtp>;
  try { otp = shieldOtp(); } catch { return Response.json({ error: 'Delivery-code encryption is not configured.' }, { status: 503 }); }
  const extension = file.type === 'video/mp4' ? 'mp4' : file.type === 'video/webm' ? 'webm' : 'mov';
  const path = `${auth.user.id}/${orderId}.${extension}`;
  const upload = await db.storage.from('fomo-shield-evidence').upload(path, file, { contentType: file.type, upsert: true });
  if (upload.error) return Response.json({ error: 'Could not store the private shipment video.' }, { status: 503 });
  const { error } = await db.rpc('fomo_shield_store_shipment_v1', { p_order: orderId, p_video_path: path, p_imei_last4: imeiLast4,
    p_otp_hash: otp.hash, p_otp_ciphertext: otp.ciphertext, p_otp_iv: otp.iv, p_otp_tag: otp.tag });
  if (error) return Response.json({ error: 'The hold expired or shipment evidence could not be recorded.' }, { status: 409 });
  if (process.env.FOMO_SHIELD_SANDBOX === 'true') {
    const transit = await db.rpc('fomo_shield_mark_in_transit_v1', { p_order: orderId, p_reference: `sandbox_${orderId}`, p_tracking_id: `sandbox-${orderId}` });
    if (!transit.error) {
    return Response.json({ state: 'in_transit', deliveryCodeIssued: true, message: 'Sandbox only: evidence passed and a simulated carrier scan was recorded. No payment or shipment occurred.' }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
    }
  }
  return Response.json({ state: 'shipment_verified', deliveryCodeIssued: false, message: 'Video review passed. The delivery code will appear after a signed carrier shipment scan.' }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
}
