import { authenticatedSupabase } from '@/lib/supabase-request';

export async function POST(request: Request) {
  const auth = await authenticatedSupabase(request);
  if (!auth) return Response.json({ error: 'Sign in required.' }, { status: 401 });
  let input: { orderId?: unknown; rating?: unknown; title?: unknown; body?: unknown; mediaUrls?: unknown };
  try { input = await request.json(); } catch { return Response.json({ error: 'Invalid JSON.' }, { status: 400 }); }
  const media = input.mediaUrls === undefined ? [] : input.mediaUrls;
  const validMedia = Array.isArray(media) && media.length <= 4 &&
    media.every((item) => typeof item === 'string' &&
      new RegExp('^' + auth.user.id + '/' + String(input.orderId) + '/[a-zA-Z0-9._-]{1,100}$').test(item));
  if (typeof input.orderId !== 'string' || !/^[0-9a-f-]{36}$/i.test(input.orderId) ||
      !Number.isInteger(input.rating) || Number(input.rating) < 1 || Number(input.rating) > 5 ||
      typeof input.title !== 'string' || input.title.length > 120 ||
      typeof input.body !== 'string' || input.body.length > 2000 || !validMedia) {
    return Response.json({ error: 'Invalid review.' }, { status: 400 });
  }
  const { data, error } = await auth.db.rpc('create_handover_review_media_v1', {
    p_order: input.orderId,
    p_rating: input.rating as number,
    p_title: input.title.trim(),
    p_body: input.body.trim(),
    p_media: media as string[],
  });
  if (error) return Response.json({ error: 'A completed handover is required to review.' }, { status: 409 });
  return Response.json({ reviewId: data, status: 'pending' }, { status: 201 });
}
