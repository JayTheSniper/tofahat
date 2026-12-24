import { Suspense } from 'react';
import { ItemRoute } from '@/components/item-route';

export default function ItemPage(){
 return <Suspense fallback={<main className="connected-page"><p role="status">جار تحميل المنتج…</p></main>}><ItemRoute/></Suspense>;
}
