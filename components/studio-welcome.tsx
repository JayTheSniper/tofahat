'use client';
import Link from 'next/link';
import { ArrowUpLeft, Sparkles, Clock3 } from 'lucide-react';
import { FomoPose } from './fomo-pose';
import { useLocale } from './site';

export function StudioWelcome(){
 const ar=useLocale()==='ar';
 return <section className="studio-welcome" aria-label={ar?'مرحباً بك في فومو ديل':'Welcome to Fomo Deal'}>
  <div className="studio-copy">
   <span className="studio-kicker"><span className="studio-dot"/>{ar?'حلبة المزادات اللحظية':'Live Flash Auctions'}</span>
   <h1>{ar?<>مزادات لحظية<br/><em>بأفضل الأسعار</em></>:<>Live auctions<br/><em>at better prices</em></>}</h1>
   <p>{ar?'آيفون • سيارات • وأكثر':'iPhone • Cars • More'}</p>
   <div className="studio-actions">
    <a href="#fomo-entry" className="studio-link"><Sparkles size={16}/>{ar?'ابدأ المزاد الآن ⚡':'Start an auction ⚡'}<ArrowUpLeft size={15}/></a>
    <Link href="/showcase" className="studio-secondary">{ar?'شاهد تجربة فومو ديل':'Explore Fomo Deal'}</Link>
   </div>
  </div>
  <div className="studio-visual" aria-hidden="true">
   <div className="studio-ring ring-a"/><div className="studio-ring ring-b"/>
   <FomoPose scene="seated" className="studio-figure"/>
   <span className="studio-float"><Clock3 size={14}/>{ar?'مزادات لحظية':'Live auctions'}</span>
  </div>
 </section>;
}
