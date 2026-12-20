'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { ShieldCheck, Sparkles, Search, Tag, CheckCircle2, ArrowUpLeft, Gift, Wallet } from 'lucide-react';

type Listing = {id:string; title:string; model:string; city:string; price_piasters:number; is_sample:boolean};
const samples:Listing[] = [
  ['iPhone 15 Pro Max · 256 GB','iPhone 15 Pro Max','Cairo',41500],
  ['iPhone 14 Pro · 128 GB','iPhone 14 Pro','Giza',31000],
  ['iPhone 16 Pro · 256 GB','iPhone 16 Pro','Cairo',47000],
  ['iPhone 15 Pro · 128 GB','iPhone 15 Pro','Alexandria',35500],
  ['iPhone 15 · 128 GB','iPhone 15','Giza',29500],
  ['iPhone 14 · 128 GB','iPhone 14','Cairo',24000],
  ['iPhone 13 · 128 GB','iPhone 13','Mansoura',19500],
  ['iPhone 16 Pro Max · 256 GB','iPhone 16 Pro Max','Alexandria',56000],
].map(([title,model,city,price],i)=>({id:'sample-'+i,title:String(title),model:String(model),city:String(city),price_piasters:Number(price)*100,is_sample:true}));

const copy = {
  ar: {brand:'تفاحات | Tofahat',sub:'سوق الأجهزة والملحقات',toggle:'EN',search:'ابحث عن موديل أو مدينة',all:'الكل',hero:'بيع وشراء الآيفون',intro:'تصفح العروض وقارن الأسعار في سوق تفاحات.',badge:'سوق تفاحات',sample:'عرض تجريبي',published:'إعلان منشور',offer:'تقديم عرض',buy:'شراء الآن',market:'السوق',inspection:'فحص ذكي',rewards:'مكافآت',wallet:'محفظتي',close:'إغلاق',unavailable:'هذه الخدمة غير متاحة حالياً.',empty:'لا توجد نتائج مطابقة.',sampleNote:'الإعلانات التجريبية غير متاحة للشراء أو تقديم العروض.',action:'تقييم الجهاز'},
  en: {brand:'Tofahat | تفاحات',sub:'Devices and accessories marketplace',toggle:'العربية',search:'Search by model or city',all:'All',hero:'Buy and sell iPhones',intro:'Browse listings and compare prices on Tofahat.',badge:'Tofahat marketplace',sample:'Sample listing',published:'Published listing',offer:'Make offer',buy:'Buy now',market:'Market',inspection:'Smart inspection',rewards:'Rewards',wallet:'My wallet',close:'Close',unavailable:'This service is currently unavailable.',empty:'No matching listings.',sampleNote:'Sample listings cannot receive offers or purchases.',action:'Device valuation'}
};
const cities:Record<string,string>={Cairo:'القاهرة',Giza:'الجيزة',Alexandria:'الإسكندرية',Mansoura:'المنصورة'};
const categories=['all','iPhone 16','iPhone 15','iPhone 14','iPhone 13'];

export default function TofahatHomePage() {
  const [locale,setLocale]=useState<'ar'|'en'>('ar');
  const [category,setCategory]=useState('all');
  const [query,setQuery]=useState('');
  const [items,setItems]=useState<Listing[]>(samples);
  const [sheet,setSheet]=useState<{title:string;sample?:boolean}|null>(null);
  const w=copy[locale];
  useEffect(()=>{
    const saved=localStorage.getItem('tofahat-locale');
    if(saved==='en') queueMicrotask(()=>setLocale('en'));
    const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if(!url||!key)return;
    const db=createClient(url,key);
    let active=true;
    void db.from('listings').select('id,title,model,city,price_piasters,is_sample').eq('status','active')
      .order('created_at',{ascending:false}).limit(60).then(({data})=>{if(active&&data?.length)setItems(data as Listing[]);});
    return ()=>{active=false;};
  },[]);
  useEffect(()=>{document.documentElement.lang=locale;document.documentElement.dir=locale==='ar'?'rtl':'ltr';},[locale]);
  const visible=useMemo(()=>items.filter(x=>(category==='all'||x.model.includes(category)) &&
    (x.title+' '+x.city+' '+(cities[x.city]||'')).toLowerCase().includes(query.trim().toLowerCase())),[items,category,query]);
  function toggle(){const next=locale==='ar'?'en':'ar';setLocale(next);localStorage.setItem('tofahat-locale',next);}
  const tabs=[{label:w.market,icon:Tag},{label:w.inspection,icon:ShieldCheck},{label:w.rewards,icon:Gift},{label:w.wallet,icon:Wallet}];
  return <div dir={locale==='ar'?'rtl':'ltr'} className="min-h-screen bg-white text-[#0A0A0A] pb-28 font-sans">
    <header className="sticky top-0 z-30 backdrop-blur-2xl bg-white/85 border-b border-black/[0.06] px-4 py-3.5">
      <div className="max-w-2xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-[#0A0A0A] flex items-center justify-center shadow-sm"><span className="text-[#00E676] font-black text-lg">ت</span></div>
          <div><h1 className="font-black text-lg tracking-tight leading-none">{w.brand}</h1><span className="text-[11px] text-gray-500 font-medium">{w.sub}</span></div>
        </div>
        <button onClick={toggle} className="px-3.5 py-1.5 rounded-full bg-[#F8F9FA] border border-black/[0.08] text-xs font-bold">{w.toggle}</button>
      </div>
      <div className="max-w-2xl mx-auto mt-3 relative">
        <Search className="w-4 h-4 text-gray-400 absolute start-3.5 top-3" />
        <input value={query} onChange={e=>setQuery(e.target.value)} placeholder={w.search} aria-label={w.search}
          className="w-full bg-[#F8F9FA] border border-black/[0.06] rounded-2xl ps-10 pe-4 py-2.5 text-sm focus:outline-[#00C853]" />
      </div>
    </header>
    <main className="max-w-2xl mx-auto px-4 pt-4 space-y-5">
      <div className="p-5 rounded-3xl bg-[#0A0A0A] text-white relative overflow-hidden shadow-lg">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#00C853]/20 text-[#00E676] text-xs font-bold"><ShieldCheck className="w-3.5 h-3.5"/>{w.badge}</span>
          <h2 className="text-xl font-extrabold leading-snug">{w.hero}</h2>
          <p className="text-xs text-gray-300">{w.intro}</p>
          <button onClick={()=>setSheet({title:w.action})} className="text-xs font-bold text-[#00E676] flex items-center gap-1"><Sparkles size={14}/>{w.action}</button>
        </div>
      </div>
      <div className="flex items-center gap-2 overflow-x-auto pb-1">{categories.map(c=><button key={c} onClick={()=>setCategory(c)} aria-pressed={category===c}
        className={'px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap '+(category===c?'bg-[#0A0A0A] text-white':'bg-[#F8F9FA] text-gray-700 border border-black/[0.05]')}>{c==='all'?w.all:c}</button>)}</div>
      {!visible.length&&<p role="status" className="text-sm text-gray-600">{w.empty}</p>}
      <div className="space-y-3.5">{visible.map(item=><article key={item.id} className="p-4 rounded-3xl bg-white border border-black/[0.07] shadow-[0_6px_24px_rgba(0,0,0,0.03)] space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div><span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold mb-1.5 bg-gray-100 text-gray-700">{item.is_sample?w.sample:w.published}</span>
            <h3 className="font-extrabold text-base">{item.title}</h3><p className="text-xs text-gray-500 mt-0.5">{locale==='ar'?(cities[item.city]||item.city):item.city}</p></div>
          <p className="text-lg font-black">{new Intl.NumberFormat(locale==='ar'?'ar-EG':'en-EG').format(item.price_piasters/100)} {locale==='ar'?'ج.م':'EGP'}</p>
        </div>
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button onClick={()=>setSheet({title:w.offer,sample:item.is_sample})} className="py-2.5 px-3 rounded-2xl bg-[#F8F9FA] border border-black/[0.08] text-xs font-extrabold">{w.offer}</button>
          <button onClick={()=>setSheet({title:w.buy,sample:item.is_sample})} className="py-2.5 px-3 rounded-2xl bg-gradient-to-b from-[#00E676] to-[#00C853] text-xs font-extrabold flex items-center justify-center gap-1">{w.buy}<ArrowUpLeft size={14}/></button>
        </div>
      </article>)}</div>
    </main>
    <nav className="fixed bottom-4 inset-x-4 max-w-md mx-auto backdrop-blur-2xl bg-white/90 border border-black/[0.08] rounded-full px-6 py-3 shadow-[0_10px_30px_rgba(0,0,0,0.08)] flex items-center justify-between text-xs font-bold">
      {tabs.map(({label,icon:Icon},i)=><button key={label} onClick={()=>i===0?setSheet(null):setSheet({title:label})} className={'flex flex-col items-center gap-0.5 '+(i===0?'text-[#00A943]':'text-gray-500')}><Icon size={17}/>{label}</button>)}
    </nav>
    {sheet&&<div className="fixed inset-0 z-50 bg-black/35 flex items-end sm:items-center justify-center p-4" onClick={()=>setSheet(null)}>
      <section role="dialog" aria-modal="true" aria-label={sheet.title} className="bg-white rounded-3xl p-6 w-full max-w-md space-y-4" onClick={e=>e.stopPropagation()}>
        <h2 className="text-lg font-black flex items-center gap-2"><CheckCircle2 size={18}/>{sheet.title}</h2>
        <p className="text-sm text-gray-600">{sheet.sample?w.sampleNote:w.unavailable}</p>
        <button className="rounded-full bg-[#0A0A0A] text-white px-5 py-2" onClick={()=>setSheet(null)}>{w.close}</button>
      </section>
    </div>}
  </div>;
}
