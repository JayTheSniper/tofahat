'use client';
import Link from 'next/link';
import { ArrowUpLeft, Sparkles, Clock3 } from 'lucide-react';
import { FomoPose } from './fomo-pose';
import { useLocale } from './site';

export function StudioWelcome(){
 const ar=useLocale()==='ar';
 return <section className="studio-welcome" aria-label={ar?'مرحباً بك في فومو':'Welcome to Fomo'}>
  <div className="studio-copy">
   <span className="studio-kicker"><span className="studio-dot"/>{ar?'حلبة المزادات اللحظية':'Live Flash Auctions'}</span>
   <h1>{ar?<>صفقتك القادمة<br/><em>مع فومو</em></>:<>Your next deal<br/><em>with Fomo</em></>}</h1>
   <p>{ar?'تابع المزادات، راجع التفاصيل، وشارك الصفقة التي تعجبك.':'Follow auctions, review details, and share the deals you love.'}</p>
   <Link href="/journey" className="studio-link"><Sparkles size={16}/>{ar?'اكتشف رحلة فومو':'Explore the Fomo journey'}<ArrowUpLeft size={15}/></Link>
  </div>
  <div className="studio-visual" aria-hidden="true">
   <div className="studio-ring ring-a"/><div className="studio-ring ring-b"/>
   <FomoPose scene="seated" className="studio-figure"/>
   <span className="studio-float"><Clock3 size={14}/>{ar?'مزادات لحظية':'Live auctions'}</span>
  </div>
 </section>;
}
