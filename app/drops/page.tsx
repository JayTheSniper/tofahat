import { Suspense } from 'react';
import { BookingStyleExplorer } from '@/components/booking-style-explorer';
export default function DropsPage(){return <Suspense fallback={<main className="booking-explorer"><p>جار تحميل صفقات اللحظة…</p></main>}><BookingStyleExplorer initialSort="sale"/></Suspense>;}
