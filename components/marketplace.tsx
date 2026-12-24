'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { DeviceIllustration } from './device-illustration';
import { DeviceViewer } from './device-viewer';
import { LivePreview } from './live-preview';
import { useLocale } from './site';
import { VerifiedReviews } from './verified-reviews';
import { Mascot } from './mascot';
import { ShareButton } from './share-button';
import { ActionDialog } from './checkout-dialog';
import { getSupabase } from '@/lib/supabase';
import { money, words, type Listing } from '@/lib/market';
import { samples } from '@/lib/samples';
import { recordInterest } from '@/lib/interest-signals';
import type { MarketCategory } from '@/lib/market-categories';

const cities: Record<string,string> = {Cairo:'القاهرة',Giza:'الجيزة',Alexandria:'الإسكندرية',Mansoura:'المنصورة'};
export function Marketplace() {
  const locale = useLocale(), w = words[locale];
  const [items,setItems] = useState<Listing[]>(samples);
  const [query,setQuery] = useState('');
  useEffect(()=>{
    const readQuery=()=>setQuery(new URLSearchParams(window.location.search).get('q') || '');
    queueMicrotask(readQuery);
    window.addEventListener('popstate',readQuery);
    window.addEventListener('tofahat-search',readQuery);
    return ()=>{window.removeEventListener('popstate',readQuery);window.removeEventListener('tofahat-search',readQuery);};
  },[]);
  const [category,setCategory] = useState('all');
  const [failed,setFailed] = useState(false);
  const [modal,setModal] = useState<{item: Listing; action: 'offer'|'buy'} | null>(null);
  useEffect(() => {
    const db = getSupabase();
    if (!db) return;
    let live = true;
    db.from('listings').select('id,title,model,city,condition,price_piasters,image_url,is_sample,seller_type')
      .eq('status','active').or('is_sample.eq.true,certified_at.not.is.null').order('created_at',{ascending:false}).limit(60)
      .then(({data,error}) => {
        if (!live) return;
        if (error) { setFailed(true); return; }
        if (data?.length) setItems(data as Listing[]);
      });
    return () => {live=false;};
  }, []);
  const visible = useMemo(() => items.filter(x =>
    (category === 'all' || x.model.includes(category)) &&
    (x.title+' '+x.city+' '+(cities[x.city] || '')).toLowerCase().includes(query.toLowerCase().trim())
  ),[items,category,query]);
  useEffect(()=>{
    const term=query.trim();if(term.length<2)return;
    const timer=window.setTimeout(()=>{
      const matched=items.find(item=>(item.title+' '+item.model).toLowerCase().includes(term.toLowerCase()));
      const categoryGuess=(matched?.model.toLowerCase().includes('iphone')||matched?.model.toLowerCase().includes('phone')?'phones':
       matched?.model.toLowerCase().includes('ipad')||matched?.model.toLowerCase().includes('mac')?'computers':
       matched?.model.toLowerCase().includes('audio')?'audio':'electronics') as MarketCategory;
      recordInterest(categoryGuess,term);
    },700);
    return()=>window.clearTimeout(timer);
  },[query,items]);
  return <main className="marketplace">
    <section className="hero mascot-hero">
      <div className="hero-content">
      <span className="hero-label">{w.market} · FomoDeal</span>
      <h1>{w.heading}</h1><p>{w.intro}</p>
      <div className="hero-actions"><Link href="/sell" className="primary">{w.sell}</Link><Link href="/welcome" className="pill">{locale==='ar'?'ساحة الأسواق':'Market stage'}</Link><ShareButton /></div>
      </div><Mascot />
    </section>
    <LivePreview/>
    <section className="quick-actions" aria-label={locale==='ar'?'وصول سريع':'Quick access'}>
      <Link href="/market"><span>◉</span><strong>{locale==='ar'?'السوق اللحظي':'Live market'}</strong><small>{locale==='ar'?'تابع أحدث الصفقات':'Follow the latest deals'}</small></Link>
      <Link href="/#market-list"><span>↗</span><strong>{locale==='ar'?'المساومة':'Make an offer'}</strong><small>{locale==='ar'?'اختر جهازاً وقدّم عرضاً':'Choose a device to offer'}</small></Link>
      <Link href="/kit"><span>✦</span><strong>{locale==='ar'?'فوموديل كيت':'FomoDeal Kit'}</strong><small>{locale==='ar'?'الإكسسوارات والحماية':'Accessories and protection'}</small></Link>
      <Link href="/exchange"><span>⇄</span><strong>{locale==='ar'?'مبادلة جهازك':'Exchange a device'}</strong><small>{locale==='ar'?'اعرض جهازك وابحث عن بديل':'Offer your device and find a swap'}</small></Link>
    </section>
    <input className="field" value={query} onChange={e=>setQuery(e.target.value)} placeholder={w.search} aria-label={w.search} />
    <div className="filters">{['all',...Array.from(new Set(items.map(item=>item.model)))].map(c=>
      <button key={c} className={'pill '+(category===c?'selected':'')} aria-pressed={category===c} onClick={()=>setCategory(c)}>{c==='all'?w.all:c}</button>)}</div>
    <h2 id="market-list" className="text-xl mb-4">{items.every(x=>x.is_sample)?w.catalog:w.latest}</h2>
    {failed && <p role="status" className="muted">{w.failed}</p>}
    {!visible.length && <p className="panel">{w.noResults}</p>}
    <div className="grid market-feed">{visible.map(item=><article key={item.id} className="card">
      <div className="product"><DeviceIllustration model={item.model}/></div>
      <div className="card-body">
        <div className="header"><span className="muted">{item.is_sample?w.catalog:w.published}</span><span className="muted">{item.is_sample?'Apple':locale==='ar'?(cities[item.city]||item.city):item.city}</span></div>
        <h3 dir="auto">{item.is_sample ? item.model : <Link href={'/listing/'+item.id}>{item.title}</Link>}</h3>
        {!item.is_sample&&<p className="price">{money(item.price_piasters,locale)}</p>}
        {item.is_sample?<div className="actions"><DeviceViewer model={item.model}/><Link className="primary" href="/sell">{w.sell}</Link></div>:<div className="actions"><button className="secondary" onClick={()=>setModal({item,action:'offer'})}>{w.offer}</button>
        <button className="primary" onClick={()=>setModal({item,action:'buy'})}>{w.buy}</button></div>}
        {!item.is_sample&&<DeviceViewer model={item.model}/>}
        {!item.is_sample && <ShareButton path={'/listing/'+item.id} title={item.title} />}
      </div>
    </article>)}</div>
    <VerifiedReviews />
    {modal && <ActionDialog item={modal.item} action={modal.action} close={()=>setModal(null)} />}
  </main>;
}
