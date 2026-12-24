import { externalPriceBenchmarkStatus, runMostaTools } from '@/lib/mosta-agent-tools';
import { benchmarkMarketPrice, type BenchmarkCurrency, type MarketBenchmark } from '@/lib/market-benchmark';
import { serviceSupabase } from '@/lib/supabase-request';

const MCP_VERSION = '2026-07-28';
const publicHeaders = { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version, Mcp-Method, Mcp-Name' };

type BenchmarkListing = { id: string; owner_id: string; title: string; brand: string | null; model: string | null; price_piasters: number; currency: string; city: string | null };
type AgentBenchmark = MarketBenchmark & { basis?: 'retail_feed' | 'live_marketplace_listings' };

function normalizedProductKey(value: string) {
  return value.normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function peerMarketBenchmark(listing: BenchmarkListing, candidates: BenchmarkListing[]): AgentBenchmark | null {
  const targetModel = normalizedProductKey([listing.brand, listing.model || listing.title].filter(Boolean).join(' '));
  if (!targetModel || !Number.isSafeInteger(Number(listing.price_piasters)) || Number(listing.price_piasters) <= 0) return null;
  const peers = candidates.filter(candidate => {
    if (candidate.id === listing.id || candidate.owner_id === listing.owner_id || candidate.currency !== listing.currency || Number(candidate.price_piasters) <= 0) return false;
    if (listing.city && candidate.city !== listing.city) return false;
    const candidateModel = normalizedProductKey([candidate.brand, candidate.model || candidate.title].filter(Boolean).join(' '));
    return candidateModel === targetModel;
  });
  const sellerPrices = new Map<string, number>();
  for (const peer of peers) {
    const current = sellerPrices.get(peer.owner_id);
    if (current === undefined || Number(peer.price_piasters) < current) sellerPrices.set(peer.owner_id, Number(peer.price_piasters));
  }
  if (sellerPrices.size < 2) return null;
  const prices = [...sellerPrices.values()].sort((a, b) => a - b);
  const middle = Math.floor(prices.length / 2);
  const referencePriceMinor = prices.length % 2 ? prices[middle] : Math.round((prices[middle - 1] + prices[middle]) / 2);
  const dealPriceMinor = Number(listing.price_piasters);
  if (referencePriceMinor <= dealPriceMinor) return null;
  return {
    status: 'verified', basis: 'live_marketplace_listings', sources: ['FomoDeal marketplace listings'], currency: listing.currency as BenchmarkCurrency,
    dealPriceMinor, referencePriceMinor,
    savingsPercent: Math.round((1 - dealPriceMinor / referencePriceMinor) * 1000) / 10,
    checkedAt: new Date().toISOString(),
  };
}

async function marketBenchmark(listingId: unknown, text = ''): Promise<AgentBenchmark | null> {
  const db = serviceSupabase();
  if (!db) return null;
  let data: BenchmarkListing | null = null;
  if (typeof listingId === 'string' && /^[0-9a-f-]{36}$/i.test(listingId)) {
    const result = await db.from('listings').select('id,owner_id,title,brand,model,price_piasters,currency,city').eq('id', listingId).eq('status', 'active').eq('is_sample', false).maybeSingle();
    data = result.data as unknown as BenchmarkListing | null;
  } else if (text.trim()) {
    const stop = new Set(['buy','find','looking','for','want','cheapest','price','deal','please','order','need','iphone','phone','device','ابي','أبي','ابغى','عايز','عايزة','دور','ابحث','جهاز','سعر','اشتري','شراء','اريد','أريد','من','في','كم','على']);
    const terms = [...new Set(text.normalize('NFKC').toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) || [])].filter(term => term.length > 1 && !stop.has(term)).slice(0, 6);
    if (terms.length >= 2) {
      const filters = terms.flatMap(term => [`title.ilike.%${term}%`, `model.ilike.%${term}%`]).join(',');
      const result = await db.from('listings').select('id,owner_id,title,brand,model,price_piasters,currency,city').eq('status', 'active').eq('is_sample', false).or(filters).limit(100);
      const candidates = (result.data || []) as unknown as BenchmarkListing[];
      const matched = candidates.map(row => {
        const key = `${row.brand || ''} ${row.model || ''} ${row.title}`.normalize('NFKC').toLocaleLowerCase();
        return { row, score: terms.filter(term => key.includes(term)).length };
      }).filter(candidate => candidate.score >= 2).sort((a, b) => b.score - a.score || a.row.price_piasters - b.row.price_piasters);
      data = matched[0]?.row || null;
    }
  }
  if (!data) return null;
  const currency = String(data.currency || '').toUpperCase();
  if (!['EGP', 'SAR', 'AED', 'USD'].includes(currency)) return null;
  const itemKey = [data.brand, data.model, data.title].filter(value => typeof value === 'string' && value.trim()).join(' ').slice(0, 180);
  const external = await benchmarkMarketPrice({ productKey: itemKey, dealPriceMinor: Number(data.price_piasters), currency: currency as BenchmarkCurrency });
  if (external.status === 'verified') return { ...external, basis: 'retail_feed' };
  if (externalPriceBenchmarkStatus.status === 'configured') return external;
  let query = db.from('listings').select('id,owner_id,title,brand,model,price_piasters,currency,city').eq('status', 'active').eq('is_sample', false).eq('currency', currency);
  if (data.city) query = query.eq('city', data.city);
  const tokens = [...new Set(normalizedProductKey([data.brand, data.model || data.title].filter(Boolean).join(' ')).split(' '))].filter(token => token.length > 1).slice(0, 6);
  if (tokens.length < 2) return null;
  query = query.or(tokens.flatMap(token => [`title.ilike.%${token}%`, `model.ilike.%${token}%`]).join(','));
  const peers = await query.limit(100);
  return peerMarketBenchmark(data, (peers.data || []) as unknown as BenchmarkListing[]);
}

const mcpTools = [
  { name: 'mosta_route', title: 'MOSTA shopping assistant', description: 'Route a shopping or merchant request and optionally compare a live listing with current retail reference prices.', inputSchema: { type: 'object', properties: { text: { type: 'string', description: 'Shopping request or merchant command, up to 500 characters.' }, listingId: { type: 'string', description: 'Optional live listing ID for current external price benchmarking.' } }, required: ['text'], additionalProperties: false } },
  { name: 'price_benchmark_status', title: 'External price benchmark status', description: 'Report whether Amazon, Noon, and local retail reference pricing is configured. MOSTA reports a saving only when recent matching data verifies it.', inputSchema: { type: 'object', properties: {}, additionalProperties: false }, outputSchema: { type: 'object', properties: { status: { type: 'string' }, sources: { type: 'array', items: { type: 'string' } }, guaranteedSavingsPercent: { type: ['number', 'null'] } }, required: ['status', 'sources', 'guaranteedSavingsPercent'], additionalProperties: false } },
];

function rpcResult(id: unknown, result: unknown) {
  return Response.json({ jsonrpc: '2.0', id, result }, { headers: { ...publicHeaders, 'Content-Type': 'application/json' } });
}

function rpcError(id: unknown, code: number, message: string, data?: unknown) {
  return Response.json({ jsonrpc: '2.0', id, error: { code, message, ...(data === undefined ? {} : { data }) } }, { status: 400, headers: publicHeaders });
}

function agentReply(text: string, benchmark: MarketBenchmark | null) {
  const action = runMostaTools(text);
  const benchmarkSummary = benchmark?.status === 'verified'
    ? ('basis' in benchmark && benchmark.basis === 'live_marketplace_listings'
      ? ` · ${benchmark.savingsPercent}% below the median of matching live listings from ${benchmark.sources.join(', ')}`
      : ` · Verified ${benchmark.savingsPercent}% below ${benchmark.sources.join(', ')} retail reference pricing`)
    : '';
  return { ...action, summary: action.summary + benchmarkSummary, market_benchmark: benchmark, external_price_benchmarks: externalPriceBenchmarkStatus };
}

export async function OPTIONS() {
  return new Response(null, { headers: publicHeaders });
}

export async function GET() {
  return Response.json({ name: 'MOSTA', description: 'Arabic-first shopping and merchant navigation agent.', input_schema: { type: 'object', required: ['text'], properties: { text: { type: 'string', maxLength: 500 } } }, output_schema: { type: 'object', required: ['type', 'href', 'summary'], properties: { type: { type: 'string' }, href: { type: 'string' }, summary: { type: 'string' }, itemId: { type: 'string' } } }, discovery: 'https://fomodeal.com/.well-known/agent.json', mcp_endpoint: 'https://fomodeal.com/api/agent', mcp_protocol_version: MCP_VERSION, llms: 'https://fomodeal.com/llms.txt', checkout_base: 'https://fomodeal.com/checkout?item=', external_price_benchmarks: externalPriceBenchmarkStatus }, { headers: { ...publicHeaders, 'Cache-Control': 'public, max-age=300' } });
}

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: 'invalid_json' }, { status: 400, headers: publicHeaders }); }
  if (body && typeof body === 'object' && 'method' in body && 'jsonrpc' in body) {
    const rpc = body as { jsonrpc?: unknown; method?: unknown; id?: unknown; params?: Record<string, unknown> };
    const method = typeof rpc.method === 'string' ? rpc.method : '';
    const id = rpc.id;
    const params = rpc.params && typeof rpc.params === 'object' ? rpc.params : {};
    if (rpc.jsonrpc !== '2.0' || !method) return rpcError(id, -32600, 'Invalid JSON-RPC request.');
    const transportMethod = request.headers.get('mcp-method');
    if (transportMethod && transportMethod !== method) return rpcError(id, -32600, 'Mcp-Method header does not match the JSON-RPC method.');
    const meta = params._meta && typeof params._meta === 'object' ? params._meta as Record<string, unknown> : {};
    const protocolVersion = meta['io.modelcontextprotocol/protocolVersion'] || request.headers.get('mcp-protocol-version');
    const legacyInitialize = method === 'initialize' && typeof params.protocolVersion === 'string';
    if (protocolVersion && protocolVersion !== MCP_VERSION && protocolVersion !== '2025-11-25') return rpcError(id, -32000, 'Unsupported MCP protocol version.', { supportedVersions: [MCP_VERSION, '2025-11-25'] });
    if (method === 'notifications/initialized' || method.startsWith('notifications/')) return new Response(null, { status: 202, headers: publicHeaders });
    if (legacyInitialize) return rpcResult(id, { protocolVersion: params.protocolVersion, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'MOSTA', version: '1.0.0' } });
    if (method === 'server/discover') return rpcResult(id, { resultType: 'complete', supportedVersions: [MCP_VERSION, '2025-11-25'], capabilities: { tools: { listChanged: false } }, _meta: { 'io.modelcontextprotocol/serverInfo': { name: 'MOSTA', version: '1.0.0' } }, ttlMs: 300000, cacheScope: 'public' });
    if (method === 'tools/list') return rpcResult(id, { resultType: 'complete', tools: mcpTools, ttlMs: 300000, cacheScope: 'public' });
    if (method === 'tools/call') {
      const name = typeof params.name === 'string' ? params.name : '';
      const headerName = request.headers.get('mcp-name');
      if (headerName && headerName !== name) return rpcError(id, -32600, 'Mcp-Name header does not match the tool name.');
      let structuredContent: unknown;
      if (name === 'mosta_route') {
        const args = params.arguments && typeof params.arguments === 'object' ? params.arguments as Record<string, unknown> : {};
        const text = typeof args.text === 'string' ? args.text.slice(0, 500).trim() : '';
        if (!text) return rpcResult(id, { isError: true, content: [{ type: 'text', text: 'A non-empty text value is required.' }] });
        const benchmark = await marketBenchmark(args.listingId, text);
        structuredContent = agentReply(text, benchmark);
      } else if (name === 'price_benchmark_status') {
        structuredContent = externalPriceBenchmarkStatus;
      } else {
        return rpcResult(id, { isError: true, content: [{ type: 'text', text: `Unknown MOSTA tool: ${name}` }] });
      }
      return rpcResult(id, { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent });
    }
    return rpcError(id, -32601, `Method not found: ${method}`);
  }
  const input = body && typeof body === 'object' ? body as { text?: unknown; listingId?: unknown } : {};
  const text = typeof input.text === 'string' ? input.text.slice(0, 500) : '';
  if (!text.trim()) return Response.json({ error: 'text_required' }, { status: 400, headers: publicHeaders });
  const benchmark = await marketBenchmark(input.listingId, text);
  return Response.json(agentReply(text, benchmark), { headers: publicHeaders });
}
