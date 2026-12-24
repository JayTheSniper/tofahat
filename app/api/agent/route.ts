import { externalPriceBenchmarkStatus, runMostaTools } from '@/lib/mosta-agent-tools';

const MCP_VERSION = '2026-07-28';
const publicHeaders = { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version, Mcp-Method, Mcp-Name' };

const mcpTools = [
  { name: 'mosta_route', title: 'MOSTA shopping assistant', description: 'Route an Arabic or English shopping or merchant request to the relevant FomoDeal flow.', inputSchema: { type: 'object', properties: { text: { type: 'string', description: 'Shopping request or merchant command, up to 500 characters.' } }, required: ['text'], additionalProperties: false } },
  { name: 'price_benchmark_status', title: 'External price benchmark status', description: 'Report whether Noon, Amazon, Talabat, and Shopify store price feeds are connected. This tool does not invent prices or savings.', inputSchema: { type: 'object', properties: {}, additionalProperties: false }, outputSchema: { type: 'object', properties: { status: { type: 'string' }, sources: { type: 'array', items: { type: 'string' } }, guaranteedSavingsPercent: { type: ['number', 'null'] } }, required: ['status', 'sources', 'guaranteedSavingsPercent'], additionalProperties: false } },
];

function rpcResult(id: unknown, result: unknown) {
  return Response.json({ jsonrpc: '2.0', id, result }, { headers: { ...publicHeaders, 'Content-Type': 'application/json' } });
}

function rpcError(id: unknown, code: number, message: string, data?: unknown) {
  return Response.json({ jsonrpc: '2.0', id, error: { code, message, ...(data === undefined ? {} : { data }) } }, { status: 400, headers: publicHeaders });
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
        structuredContent = { ...runMostaTools(text), external_price_benchmarks: externalPriceBenchmarkStatus };
      } else if (name === 'price_benchmark_status') {
        structuredContent = externalPriceBenchmarkStatus;
      } else {
        return rpcResult(id, { isError: true, content: [{ type: 'text', text: `Unknown MOSTA tool: ${name}` }] });
      }
      return rpcResult(id, { content: [{ type: 'text', text: JSON.stringify(structuredContent) }], structuredContent });
    }
    return rpcError(id, -32601, `Method not found: ${method}`);
  }
  const text = body && typeof body === 'object' && 'text' in body && typeof body.text === 'string' ? body.text.slice(0, 500) : '';
  if (!text.trim()) return Response.json({ error: 'text_required' }, { status: 400, headers: publicHeaders });
  return Response.json({ ...runMostaTools(text), external_price_benchmarks: externalPriceBenchmarkStatus }, { headers: publicHeaders });
}
