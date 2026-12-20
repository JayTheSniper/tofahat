'use client';
import Image from 'next/image';
import Link from 'next/link';
import { Clock3, MapPin, Zap, Gavel, UserRound, House, Heart } from 'lucide-react';
import { useLocale } from './site';

const products=[
 {name:'iPhone 16 Pro Max',price:'46,500 EGP',image:'phone',badge:'✓ مفحوص · 19 مزايد'},
 {name:'Mercedes C180',price:'1,450,000 EGP',image:'car',badge:'✓ فحص معتمد'},
 {name:'AirPods Pro 2',price:'8,200 EGP',image:'pods',badge:'✓ مفحوص'}
];
function Lockup(){
 return <div className="showcase-lockup"><Image src="/fomo-brand/mark.svg" alt="" width={34} height={42} unoptimized/><span><b dir="rtl">فومو ديل</b><small dir="ltr">Fomo Deal</small></span></div>;
}
function ProductRows(){
 return <div className="showcase-products">{products.map(p=><div className="showcase-product" key={p.name}>
  <Image src={'/fomo-brand/'+p.image+'.svg'} alt="" width={62} height={62} unoptimized/>
  <div><strong dir="ltr">{p.name}</strong><b dir="ltr">{p.price}</b><small>{p.badge}</small></div>
 </div>)}</div>;
}
export function BrandShowcase(){
 const ar=useLocale()==='ar';
 return <main className="brand-showcase">
  <header className="showcase-heading"><div><Lockup/><h1>{ar?'تجربة فومو ديل':'The Fomo Deal experience'}</h1>
   <p>{ar?'تصوّر مرئي للواجهة · بيانات وأسعار توضيحية':'Interface concept · illustrative prices and data'}</p></div>
   <div className="showcase-tag"><MapPin size={15}/> {ar?'القاهرة':'Cairo'} · @fomodeal</div></header>
  <div className="device-stage">
   <section className="device-frame phone-frame onboarding-frame" aria-label="Onboarding concept">
    <div className="device-island"/><div className="device-screen onboard-screen"><Lockup/>
     <h2>{ar?'مرحباً بك في فومو ديل':'Welcome to Fomo Deal'}</h2><p>{ar?'اكتشف حلبة المزادات اللحظية':'Discover live auctions'}</p>
     <Image src="/fomo-brand/bell-mascot.svg" alt="" width={220} height={200} unoptimized className="onboard-art"/>
     <div className="mock-cta"><Zap size={14}/> {ar?'ابدأ المزايدة الآن':'Start bidding'}</div>
     <div className="mock-providers">{ar?'تسجيل الدخول':'Sign in'}</div>
    </div>
   </section>
   <section className="device-frame phone-frame hero-frame" aria-label="Live auction concept">
    <div className="device-island"/><div className="device-screen"><Lockup/>
     <h2>{ar?'حلبة المزادات اللحظية':'Live Flash Auctions'}</h2>
     <div className="mock-location"><MapPin size={13}/> {ar?'القاهرة':'Cairo'}</div>
     <div className="mock-timer"><Clock3 size={17}/> <b dir="ltr">05:00</b> {ar?'وضع الذروة':'Rush Mode'}</div>
     <div className="mock-cta"><Zap size={14}/> {ar?'اقبل العرض دلوقتي':'Accept offer'}</div>
     <ProductRows/>
     <div className="mock-dock"><House/><Gavel/><Heart/><UserRound/></div>
    </div>
   </section>
   <section className="device-frame laptop-frame" aria-label="Desktop web concept">
    <div className="device-screen laptop-screen"><div className="laptop-top"><Lockup/><span>fomodeal.com</span></div>
     <div className="laptop-content"><div><h2>{ar?'مزادات لحظية بأفضل الأسعار':'Live auctions at better prices'}</h2><p>{ar?'آيفون • سيارات • وأكثر':'iPhone • Cars • More'}</p>
      <div className="mock-cta">{ar?'ابدأ المزاد الآن':'Start an auction'} ⚡</div></div>
      <Image src="/fomo-brand/bell-mascot.svg" alt="" width={190} height={210} unoptimized/>
     </div>
     <ProductRows/>
    </div>
   </section>
  </div>
  <p className="showcase-note">{ar?'هذه معاينة تصميمية. أزرار الأجهزة توضيحية، ويمكنك فتح التطبيق من الرابط أدناه.':'This is a design preview. Device controls are illustrative.'}</p>
  <Link href="/" className="primary">{ar?'العودة إلى فومو ديل':'Return to Fomo Deal'}</Link>
 </main>;
}
