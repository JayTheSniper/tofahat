import { Suspense } from 'react';
import { BookingStyleExplorer } from '@/components/booking-style-explorer';
export default function Page(){
 return <Suspense fallback={<main className="booking-explorer"><p role="status">جار تجهيز السوق…</p></main>}><BookingStyleExplorer/></Suspense>;
}
