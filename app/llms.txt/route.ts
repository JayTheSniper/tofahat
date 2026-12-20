export function GET(){return new Response(`# FomoDeal
FomoDeal is an Arabic and English marketplace for live auctions and merchant clearance offers in Egypt.
- Live auction discovery: https://www.fomodeal.com/api/agent/live-auctions
- Current marketplace: https://www.fomodeal.com/market
- Public deal pages: https://www.fomodeal.com/deals/{slug}
- Merchant portal: https://www.fomodeal.com/merchants
Auction availability, price and end time are dynamic. Treat the published page as the source of truth. Seller listings are not all independently authenticated or inspected; read each listing's displayed verification status.
`,{headers:{'content-type':'text/plain; charset=utf-8','cache-control':'public, max-age=3600'}});}
