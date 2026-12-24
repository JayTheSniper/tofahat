import { Suspense } from 'react';
import { CheckoutRoute } from '@/components/checkout-route';

export default function CheckoutPage(){
 return <Suspense fallback={<main className="connected-page"><p role="status">جار تجهيز الطلب…</p></main>}><CheckoutRoute/></Suspense>;
}
