export async function GET() {
  return Response.json({
    name:'FomoDeal',
    url:'https://fomodeal.com',
    description:'Arabic-first marketplace, store listings, FomoCash deals, and the MOSTA shopping assistant.',
    capabilities:{liveDeals:'https://fomodeal.com/api/market',mosta:'https://fomodeal.com/api/agent',checkoutRequiresAuthenticatedBuyer:true,externalPriceBenchmarks:'not_configured',protocols:['HTTP JSON'],mcp:'not_configured'},
    terms:'https://fomodeal.com/terms'
  },{headers:{'Cache-Control':'public, max-age=3600'}});
}
