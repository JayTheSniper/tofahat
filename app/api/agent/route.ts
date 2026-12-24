import { externalPriceBenchmarkStatus, runMostaTools } from '@/lib/mosta-agent-tools';

const publicHeaders = { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };

export async function OPTIONS() {
  return new Response(null, { headers: publicHeaders });
}

export async function GET() {
  return Response.json({ name: 'MOSTA', description: 'Arabic-first shopping and merchant navigation agent.', input_schema: { type: 'object', required: ['text'], properties: { text: { type: 'string', maxLength: 500 } } }, output_schema: { type: 'object', required: ['type', 'href', 'summary'], properties: { type: { type: 'string' }, href: { type: 'string' }, summary: { type: 'string' }, itemId: { type: 'string' } } }, discovery: 'https://fomodeal.com/.well-known/agent.json', llms: 'https://fomodeal.com/llms.txt', checkout_base: 'https://fomodeal.com/checkout?item=', external_price_benchmarks: externalPriceBenchmarkStatus }, { headers: { ...publicHeaders, 'Cache-Control': 'public, max-age=300' } });
}

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: 'invalid_json' }, { status: 400, headers: publicHeaders }); }
  const text = body && typeof body === 'object' && 'text' in body && typeof body.text === 'string' ? body.text.slice(0, 500) : '';
  if (!text.trim()) return Response.json({ error: 'text_required' }, { status: 400, headers: publicHeaders });
  return Response.json({ ...runMostaTools(text), external_price_benchmarks: externalPriceBenchmarkStatus }, { headers: publicHeaders });
}
