import { runMostaTools } from '@/lib/mosta-agent-tools';

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: 'invalid_json' }, { status: 400 }); }
  const text = body && typeof body === 'object' && 'text' in body && typeof body.text === 'string' ? body.text.slice(0, 500) : '';
  if (!text.trim()) return Response.json({ error: 'text_required' }, { status: 400 });
  return Response.json(runMostaTools(text), { headers: { 'Cache-Control': 'no-store' } });
}
