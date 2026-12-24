'use client';
import { useEffect, useRef, useState } from 'react';
import { SocialSignIn } from './social-sign-in';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { money, words, type Listing } from '@/lib/market';
import { commerceEnabled } from '@/lib/features';
import { recordCompletedOrder } from '@/lib/user-memory';

export function ActionDialog({item,action,close}: {item:Listing; action:'offer'|'buy'; close:()=>void}) {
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
      if(!result.error) {setFinished(true);if(action==='buy')recordCompletedOrder(String((result.data as {order_id?:string}|null)?.order_id||requestId));}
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
      {action==='buy' && <p className="muted">FOMO50 · FREECHECK · KIT99</p>}
      <p className="muted">{w.inspectionFee} · {w.care}</p>
      <button className="primary" disabled={busy||finished||(action==='buy'&&!!promo.trim()&&!quote)} onClick={()=>void submit()}>{w.submit}</button></>}
    {message && <p role="status">{message}</p>}
  </dialog>;
}
