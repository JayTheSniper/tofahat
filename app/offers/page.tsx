import { Suspense } from 'react';
import { OffersRoute } from '@/components/offers-route';

export default function Page() {
  return <Suspense fallback={<main><p role="status">جار تجهيز الطلب…</p></main>}><OffersRoute/></Suspense>;
}
