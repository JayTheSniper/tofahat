'use client';
import { useState } from 'react';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { commerceEnabled } from '@/lib/features';
import { money, words } from '@/lib/market';
type Counter={offer_id:string;amount_piasters:number;status:string};
type Offer={id:string;buyer_id:string;amount_piasters:number;status:string;listing_id:string};
export function OffersPanel() {
  const locale=useLocale(),w=words[locale];
  const [rows,setRows]=useState<Offer[]>([]),[user,setUser]=useState(''),[message,setMessage]=useState('');
  const [counters,setCounters]=useState<Record<string,Counter>>({});
  const [amounts,setAmounts]=useState<Record<string,string>>({});
  async function load() {
    const db=getSupabase(); if(!db){setMessage(w.unavailable);return;}
    const {data:{user}}=await db.auth.getUser();
    if(!user){setMessage(w.signInRequired);return;}
    const result=await db.from('offers').select('id,buyer_id,amount_piasters,status,listing_id').order('created_at',{ascending:false}).limit(50);
    if(result.error){setMessage(w.error);return;}
    const offers=result.data as Offer[];
    const cs=commerceEnabled && offers.length ? await db.from('offer_counters').select('offer_id,amount_piasters,status').in('offer_id',offers.map(o=>o.id)) : {data:[]};
    setCounters(Object.fromEntries((cs.data as Counter[] ?? []).map(c=>[c.offer_id,c])));
    setUser(user.id);setRows(offers);setMessage('');
  }
  async function respond(row:Offer,decision:'accepted'|'rejected'|'withdrawn') {
    const db=getSupabase(); if(!db)return;
    const r=decision==='withdrawn'?await db.rpc('withdraw_offer',{p_offer_id:row.id}):
      await db.rpc('respond_to_offer',{p_offer_id:row.id,p_decision:decision});
    if(r.error){setMessage(w.error);return;}
    await load();
  }
  async function counter(row:Offer) {
    const db=getSupabase(), amount=Number(amounts[row.id]);
    if(!db || !Number.isFinite(amount) || amount<=0 || amount>1000000000){setMessage(w.invalid);return;}
    const r=await db.rpc('send_counter_v4',{p_offer_id:row.id,p_amount_piasters:Math.round(amount*100)});
    if(r.error){setMessage(w.error);return;} await load();
  }
  async function answerCounter(row:Offer,accept:boolean) {
    const db=getSupabase(), c=counters[row.id]; if(!db||!c)return;
    const r=await db.rpc('respond_counter_v4',{p_offer_id:row.id,p_accept:accept,p_expected_amount:c.amount_piasters});
    if(r.error){setMessage(w.error);return;} await load();
  }
  return <main><h1 className="text-3xl font-black mt-6">{locale==='ar'?'العروض':'Offers'}</h1>
    <section className="panel"><button className="primary" onClick={()=>void load()}>{locale==='ar'?'تحميل العروض':'Load offers'}</button>
    {message&&<p role="status">{message}</p>}
    {rows.map(r=><article className="panel" key={r.id}><p>{money(r.amount_piasters,locale)} · {r.status}</p>
      {commerceEnabled && counters[r.id]?.status==='pending' && r.status==='pending' && <div className="panel">
        <p>{locale==='ar'?'العرض المقابل':'Counter offer'} · {money(counters[r.id].amount_piasters,locale)}</p>
        {r.buyer_id===user && <div className="actions">
          <button className="primary" onClick={()=>void answerCounter(r,true)}>{locale==='ar'?'اقبل العرض دلوقتي ⚡':'Accept offer'}</button>
          <button className="secondary" onClick={()=>void answerCounter(r,false)}>{locale==='ar'?'رفض':'Decline'}</button>
        </div>}
      </div>}
      {commerceEnabled && r.status==='pending' && r.buyer_id!==user && <div className="actions">
        <input className="field" type="number" min="1" placeholder={w.amount} value={amounts[r.id]||''}
          onChange={e=>setAmounts({...amounts,[r.id]:e.target.value})} />
        <button className="secondary" onClick={()=>void counter(r)}>{locale==='ar'?'إرسال عرض مقابل':'Send counter offer'}</button>
      </div>}
      {commerceEnabled && r.status==='pending' && <div className="actions">{r.buyer_id===user ?
        <button className="secondary" onClick={()=>void respond(r,'withdrawn')}>{locale==='ar'?'سحب العرض':'Withdraw'}</button> :
        <><button className="primary" onClick={()=>void respond(r,'accepted')}>{locale==='ar'?'اقبل العرض دلوقتي ⚡':'Accept offer'}</button>
        <button className="secondary" onClick={()=>void respond(r,'rejected')}>{locale==='ar'?'رفض':'Reject'}</button></>}
      </div>}
    </article>)}</section>
  </main>;
}
