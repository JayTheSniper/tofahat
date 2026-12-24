import { Suspense } from 'react';
import { BookingStyleExplorer } from '@/components/booking-style-explorer';
import { FomoCashLiveRoom } from '@/components/fomo-cash-live-room';
export const metadata={title:'حدث سبوبة ⚡ | سبوبة',description:'عروض متاحة الآن بسعر ومخزون واضحين، مع متابعة آمنة للشراء.',openGraph:{title:'حدث سبوبة ⚡ | سبوبة',description:'عروض متاحة الآن بسعر ومخزون واضحين، مع متابعة آمنة للشراء.',url:'https://sboba.com/drops',images:['https://sboba.com/brand/app-icon-yellow.png'],locale:'ar_EG',type:'website'},twitter:{card:'summary_large_image',title:'حدث سبوبة ⚡ | سبوبة',description:'عروض متاحة الآن بسعر ومخزون واضحين، مع متابعة آمنة للشراء.',images:['https://sboba.com/brand/app-icon-yellow.png']}};
export default function DropsPage(){return <><FomoCashLiveRoom/><Suspense fallback={<main className="booking-explorer"><p>جار تحميل حدث سبوبة…</p></main>}><BookingStyleExplorer initialSort="sale" fomoCash/></Suspense></>;}
