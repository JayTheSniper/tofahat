'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DeviceIllustration } from './device-illustration';
import { DeviceViewer } from './device-viewer';
import { LivePreview } from './live-preview';
import { useLocale } from './site';
import { VerifiedReviews } from './verified-reviews';
import { Mascot } from './mascot';
import { ShareButton } from './share-button';
import { SocialSignIn } from './social-sign-in';
import { getSupabase } from '@/lib/supabase';
import { money, words, type Listing } from '@/lib/market';
import { samples } from '@/lib/samples';
import { commerceEnabled } from '@/lib/features';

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
  return <main className="marketplace">
    <section className="hero mascot-hero">
      <div className="hero-content">
      <span className="hero-label">{w.market} · Fomo Deal</span>
      <h1>{w.heading}</h1><p>{w.intro}</p>
      <div className="hero-actions"><Link href="/sell" className="primary">{w.sell}</Link><Link href="/welcome" className="pill">{locale==='ar'?'ساحة المزادات':'Auction stage'}</Link><ShareButton /></div>
      </div><Mascot />
    </section>
    <LivePreview/>
    <section className="quick-actions" aria-label={locale==='ar'?'وصول سريع':'Quick access'}>
      <Link href="/auctions"><span>◉</span><strong>{locale==='ar'?'المزاد اللحظي':'Live auctions'}</strong><small>{locale==='ar'?'تابع المزايدات':'Follow bids'}</small></Link>
      <Link href="/#market-list"><span>↗</span><strong>{locale==='ar'?'المساومة':'Make an offer'}</strong><small>{locale==='ar'?'اختر جهازاً وقدّم عرضاً':'Choose a device to offer'}</small></Link>
      <Link href="/kit"><span>✦</span><strong>{locale==='ar'?'فومو ديل كيت':'Fomo Deal Kit'}</strong><small>{locale==='ar'?'الإكسسوارات والحماية':'Accessories and protection'}</small></Link>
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
function ActionDialog({item,action,close}: {item:Listing; action:'offer'|'buy'; close:()=>void}) {
  const locale=useLocale(), w=words[locale];
  const [amount,setAmount]=useState('');
  const [promo,setPromo]=useState('');
  const [care,setCare]=useState(false);
  const [requestId]=useState(()=>crypto.randomUUID());
  const [finished,setFinished]=useState(false);
  const [quote,setQuote]=useState<{total_piasters:number;discount_piasters:number}|null>(null);
  const [email,setEmail]=useState('');
  const [code,setCode]=useState('');
  const [signed,setSigned]=useState(false);
  const [sent,setSent]=useState(false);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{ref.current?.showModal(); const db=getSupabase(); if(db) void db.auth.getUser().then(({data})=>setSigned(!!data.user));},[]);
  async function signIn(verify:boolean) {
    if(!commerceEnabled){setMessage(w.unavailable);return;}
    const db=getSupabase(); if(!db) {setMessage(w.unavailable);return;}
    setBusy(true);
    try {
      const result=verify?await db.auth.verifyOtp({email,token:code,type:'email'}):await db.auth.signInWithOtp({email});
      if(result.error) setMessage(w.error);
      else if(verify) {setSigned(true);setMessage('');}
      else {setSent(true);setMessage(w.sent);}
    } finally {setBusy(false);}
  }
  async function checkPromo() {
    const db=getSupabase(); if(!db){setMessage(w.unavailable);return;}
    setBusy(true);
    try {
      const result=await db.rpc('quote_checkout_v4',{p_listing_id:item.id,p_code:promo.trim(),p_care_kit:care});
      if(result.error){setQuote(null);setMessage(w.promoUnavailable);}
      else {setQuote(result.data);setMessage('');}
    } finally {setBusy(false);}
  }
  async function submit() {
    if(!commerceEnabled){setMessage(w.unavailable);return;}
    const db=getSupabase(); if(!db) {setMessage(w.unavailable);return;}
    if(action==='offer' && promo.trim()) {setMessage(w.promoUnavailable);return;}
    const {data:{user}}=await db.auth.getUser();
    if(!user) {setSigned(false);setMessage(w.signInRequired);return;}
    const value=Number(amount);
    if(action==='offer' && (!Number.isFinite(value)||value<=0||value>1000000000)) {setMessage(w.invalid);return;}
    setBusy(true);
    try {
      const result=action==='buy'
        ? await db.rpc('checkout_v4',{p_listing_id:item.id,p_request_id:requestId,p_code:promo.trim(),p_care_kit:care})
        : await db.from('offers').insert({listing_id:item.id,buyer_id:user.id,amount_piasters:Math.round(value*100),message:'',status:'pending'});
      setMessage(result.error?w.error:action==='buy'?w.order:w.offered);
      if(!result.error) setFinished(true);
    } finally {setBusy(false);}
  }
  return <dialog ref={ref} className="dialog" onCancel={close} style={{position:'fixed',inset:0,margin:'auto',border:'none',color:'#101411'}}>
    <div className="header"><h2>{action==='offer'?w.offer:w.buy}</h2><button className="pill" onClick={close}>{w.close}</button></div>
    <p dir="auto">{item.title} · {money(item.price_piasters,locale)}</p>
    {item.is_sample ? <p className="muted">{w.catalogOnly}</p> : !commerceEnabled ? <p className="muted">{w.unavailable}</p> : !signed ?
      <><SocialSignIn /><input className="field" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder={w.email} aria-label={w.email} />
      {sent && <input className="field" value={code} onChange={e=>setCode(e.target.value)} placeholder={w.code} aria-label={w.code} />}
      <button className="primary" disabled={busy||!email||(sent&&!code)} onClick={()=>void signIn(sent)}>{sent?w.verify:w.send}</button></> :
      <>{action==='offer' && <input className="field" type="number" min="1" step=".01" value={amount} onChange={e=>setAmount(e.target.value)} placeholder={w.amount} aria-label={w.amount} />}
      {action==='buy' && <label><input type="checkbox" checked={care} onChange={e=>{setCare(e.target.checked);setQuote(null);}} /> {w.care}</label>}
      {action==='buy' && <input className="field" value={promo} onChange={e=>{setPromo(e.target.value.toUpperCase());setQuote(null);}} placeholder={w.promo} aria-label={w.promo} />}
      {action==='buy' && promo.trim() && <button className="secondary" disabled={busy} onClick={()=>void checkPromo()}>{locale==='ar'?'التحقق من الرمز':'Check code'}</button>}
      {action==='buy' && <p className="price">{money(quote?.total_piasters ?? item.price_piasters+50000+(care?64900:0),locale)}</p>}
      {action==='buy' && <p className="muted">TOFAHAT50 · FREECHECK · KIT99 · AHMED200</p>}
      <p className="muted">{w.inspectionFee} · {w.care}</p>
      <button className="primary" disabled={busy||finished||(action==='buy'&&!!promo.trim()&&!quote)} onClick={()=>void submit()}>{w.submit}</button></>}
    {message && <p role="status">{message}</p>}
  </dialog>;
}
