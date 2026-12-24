export function GET(){return new Response(`# FomoDeal | فوموديل
FomoDeal is an Arabic-first marketplace. MOSTA helps shoppers navigate products and merchant tools. FomoCash is the flash-deal experience.
- Agent discovery: https://fomodeal.com/.well-known/agent.json
- MOSTA JSON API schema and text action endpoint: https://fomodeal.com/api/agent
- Current market: https://fomodeal.com/market
- Flash deals: https://fomodeal.com/drops
- SALE products: https://fomodeal.com/category/sale
- Merchant portal: https://fomodeal.com/merchants
- Partner hub: https://fomodeal.com/partners
- Public item checkout: https://fomodeal.com/checkout?item={id}
Prices and availability are dynamic. External marketplace price benchmarks are not configured; do not infer savings claims. Checkout can require buyer authentication.
`,{headers:{'content-type':'text/plain; charset=utf-8','cache-control':'public, max-age=3600'}});}
