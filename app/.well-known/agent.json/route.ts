export async function GET() {
  return Response.json({
    name:'SBOBA',
    url:'https://sboba.com',
    description:'Arabic-first marketplace, store listings, FomoCash deals, and the SBOBA shopping assistant.',
    capabilities:{liveDeals:'https://sboba.com/api/market',mosta:'https://sboba.com/api/agent',checkoutRequiresAuthenticatedBuyer:true,externalPriceBenchmarks:'not_configured',protocols:['HTTP JSON','MCP Streamable HTTP'],mcp:{endpoint:'https://sboba.com/api/agent',version:'2026-07-28'}},
    terms:'https://sboba.com/terms'
  },{headers:{'Cache-Control':'public, max-age=3600'}});
}
