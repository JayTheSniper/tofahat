import { Suspense } from 'react';
import { StoreRoute } from '@/components/store-route';

export const instant=false;
export default function StorePage(){
 return <Suspense fallback={<main className="connected-page"><p role="status">جار تحميل المتجر…</p></main>}><StoreRoute/></Suspense>;
}
