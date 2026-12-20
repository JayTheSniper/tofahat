export async function GET() {
  return Response.json({
    name:'FomoDeal',
    url:'https://www.fomodeal.com',
    description:'Live auctions and verified marketplace listings in Egypt and MENA.',
    capabilities:{liveAuctions:'https://www.fomodeal.com/api/agent/live-auctions',checkoutRequiresAuthenticatedBuyer:true},
    terms:'https://www.fomodeal.com/terms'
  },{headers:{'Cache-Control':'public, max-age=3600'}});
}
