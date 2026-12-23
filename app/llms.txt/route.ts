export function GET(){return new Response(`# FomoDeal
FomoDeal is an Arabic and English marketplace for live markets and merchant clearance offers in Egypt.
- Live market discovery: https://fomodeal.com/api/agent/live-auctions
- Current marketplace: https://fomodeal.com/market
- Public deal pages: https://fomodeal.com/deals/{slug}
- Merchant portal: https://fomodeal.com/merchants
Market availability, price and end time are dynamic. Treat the published page as the source of truth. Seller listings are not all independently authenticated or inspected; read each listing's displayed verification status.
`,{headers:{'content-type':'text/plain; charset=utf-8','cache-control':'public, max-age=3600'}});}
