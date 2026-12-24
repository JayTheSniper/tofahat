import { Suspense } from 'react';
import { BookingStyleExplorer } from '@/components/booking-style-explorer';
import { FomoCashLiveRoom } from '@/components/fomo-cash-live-room';
export const metadata={title:'فومو كاش ⚡ | فوموديل',description:'عروض متاحة الآن بسعر ومخزون واضحين، مع متابعة آمنة للشراء.',openGraph:{title:'فومو كاش ⚡ | فوموديل',description:'عروض متاحة الآن بسعر ومخزون واضحين، مع متابعة آمنة للشراء.',url:'https://fomodeal.com/drops',images:['https://fomodeal.com/brand/fomodeal-bell.png'],locale:'ar_EG',type:'website'},twitter:{card:'summary_large_image',title:'فومو كاش ⚡ | فوموديل',description:'عروض متاحة الآن بسعر ومخزون واضحين، مع متابعة آمنة للشراء.',images:['https://fomodeal.com/brand/fomodeal-bell.png']}};
export default function DropsPage(){return <><FomoCashLiveRoom/><Suspense fallback={<main className="booking-explorer"><p>جار تحميل فومو كاش…</p></main>}><BookingStyleExplorer initialSort="sale" fomoCash/></Suspense></>;}
