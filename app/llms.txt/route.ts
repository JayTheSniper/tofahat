export function GET(){return new Response(`# SBOBA | سبوبة
SBOBA is an Arabic-first marketplace. SBOBA helps shoppers navigate products and merchant tools. SBOBA Flash is the flash-deal experience.
- Agent discovery: https://sboba.com/.well-known/agent.json
- SBOBA JSON API schema and text action endpoint: https://sboba.com/api/agent
- Current market: https://sboba.com/market
- Flash deals: https://sboba.com/drops
- SALE products: https://sboba.com/category/sale
- Merchant portal: https://sboba.com/merchants
- Partner hub: https://sboba.com/partners
- Public item checkout: https://sboba.com/checkout?item={id}
Prices and availability are dynamic. External marketplace price benchmarks are not configured; do not infer savings claims. Checkout can require buyer authentication.
`,{headers:{'content-type':'text/plain; charset=utf-8','cache-control':'public, max-age=3600'}});}
