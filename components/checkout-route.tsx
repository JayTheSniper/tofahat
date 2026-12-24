'use client';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ConnectedCheckoutPage } from './connected-checkout-page';

export function CheckoutRoute(){
 const search=useSearchParams(),item=search.get('item'),tradeInCreditId=search.get('tradeInCreditId')||'';
 if(!item)return <main className="connected-page"><section className="connected-empty"><h1>اختر منتجاً من السوق</h1><p>ابدأ من السوق لعرض تفاصيل المنتج ومتابعة الطلب.</p><Link className="primary" href="/market">استكشف السوق</Link></section></main>;
 return <ConnectedCheckoutPage id={item} tradeInCreditId={tradeInCreditId}/>;
}
