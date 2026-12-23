import { checkoutPrice, currencies } from '@/lib/monetization';
import { providerNames, providerReady, paymobMethods } from '@/lib/providers/payments';
export async function GET(request:Request) {
 const requested=new URL(request.url).searchParams.get('currency');
 const anyProviderReady=providerNames.some(providerReady);
 return Response.json({ providers:providerNames.map(id=>({id,ready:providerReady(id)})),
  prices:Object.fromEntries(['boost','verified'].map(kind=>[kind,Object.fromEntries(currencies.map(currency=>[currency,checkoutPrice(kind as 'boost'|'verified',currency,process.env)]))])),
  paymobMethods:Object.fromEntries(currencies.map(c=>[c,providerReady('paymob')?Object.keys(paymobMethods(c)):[]])),
  requestedCurrency:requested,
  sandbox:process.env.FOMO_GATEWAY_LIVE!=='true'||!anyProviderReady
 },{headers:{'Cache-Control':'no-store'}});
}
