'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getSupabase } from '@/lib/supabase';
import { commerceEnabled } from '@/lib/features';
import { money, words } from '@/lib/market';
import { useLocale } from './site';
import { SocialSignIn } from './social-sign-in';
import { DealCelebration } from './deal-celebration';

type Order={id:string;device_price_piasters:number;buyer_total_due_piasters:number;order_status:string;payment_status:string;created_at:string;buyer_id:string;seller_id:string};
type Inspection={id:string;order_id:string;status:string;final_result:string;assigned_inspector_id:string|null};
type Entry={id:string;points:number;reason:string;created_at:string};
const checks=['device_identity','activation_lock','display_touch','battery_health','camera_audio','buttons_connectivity','body_liquid_damage'] as const;
const checkLabels={
 ar:['هوية الجهاز','قفل التنشيط','الشاشة واللمس','صحة البطارية','الكاميرا والصوت','الأزرار والاتصال','الهيكل وأضرار السوائل'],
 en:['Device identity','Activation lock','Display and touch','Battery health','Camera and audio','Buttons and connectivity','Body and liquid damage']
};
const states:Record<string,[string,string]> = {
 awaiting_payment:['بانتظار الدفع','Awaiting payment'],payment_confirmed:['تم تأكيد الدفع','Payment confirmed'],
 inspection_scheduled:['الفحص مجدول','Inspection scheduled'],inspection_in_progress:['الفحص جارٍ','Inspection in progress'],
 inspection_passed:['اجتاز الفحص','Inspection passed'],inspection_failed_pending_relist:['لم يجتز الفحص','Inspection failed'],
 handover_pending:['بانتظار التسليم','Awaiting handover'],completed:['مكتمل','Completed'],cancelled:['ملغى','Cancelled'],
 disputed:['قيد النزاع','Disputed'],not_configured:['الدفع غير متاح','Payment not configured'],pending:['قيد الانتظار','Pending'],
 paid:['مدفوع','Paid'],failed:['فشل','Failed'],refunded:['مسترد','Refunded'],requested:['مطلوب','Requested'],
 scheduled:['مجدول','Scheduled'],in_progress:['جارٍ','In progress'],pass:['اجتاز','Pass'],fail:['لم يجتز','Fail']
};
export function ServicePortal({kind}:{kind:'inspection'|'rewards'|'wallet'}) {
 const locale=useLocale(),w=words[locale], ar=locale==='ar';
 const [uid,setUid]=useState(''),[email,setEmail]=useState(''),[code,setCode]=useState(''),[sent,setSent]=useState(false);
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false);
 const [orders,setOrders]=useState<Order[]>([]),[cases,setCases]=useState<Inspection[]>([]),[entries,setEntries]=useState<Entry[]>([]);
 const [referral,setReferral]=useState(''),[input,setInput]=useState('');
 const [results,setResults]=useState<Record<string,Record<string,boolean>>>({});
 function label(s:string){return states[s]?.[ar?0:1]||s;}
 async function load() {
  const db=getSupabase(); if(!db){setMessage(w.unavailable);return;}
  const {data:{user}}=await db.auth.getUser();
  if(!user){setUid('');setLoaded(true);return;}
  setUid(user.id);setBusy(true);
  try {
   if(kind==='rewards') {
    const ledger=await db.from('reward_points_ledger').select('id,points,reason,created_at').eq('user_id',user.id).order('created_at',{ascending:false});
    const ref=await db.rpc('my_referral_code');
    if(ledger.error||ref.error) setMessage(w.error);
    setEntries((ledger.data||[]) as Entry[]);setReferral(typeof ref.data==='string'?ref.data:'');
   } else {
    const r=await db.from('orders').select('id,device_price_piasters,buyer_total_due_piasters,order_status,payment_status,created_at,buyer_id,seller_id')
      .or('buyer_id.eq.'+user.id+',seller_id.eq.'+user.id).order('created_at',{ascending:false}).limit(50);
    if(r.error){setMessage(w.error);return;}
    const list=(r.data||[]) as Order[];setOrders(list);
    if(kind==='inspection') {
     const ids=list.map(o=>o.id);
     const own=ids.length?await db.from('inspection_cases').select('id,order_id,status,final_result,assigned_inspector_id').in('order_id',ids):{data:[],error:null};
     const assigned=await db.from('inspection_cases').select('id,order_id,status,final_result,assigned_inspector_id').eq('assigned_inspector_id',user.id);
     if(own.error||assigned.error)setMessage(w.error);
     setCases([...new Map([...(own.data||[]),...(assigned.data||[])].map(c=>[c.id,c as Inspection])).values()]);
    }
   }
  } finally {setBusy(false);setLoaded(true);}
 }
 useEffect(()=>{queueMicrotask(()=>void load()); // Load authenticated records from Supabase.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[kind]);
 useEffect(()=>{
  if(kind==='rewards'){
   try{const ref=localStorage.getItem('fomo-pending-referral');if(ref)setInput(ref);}catch{}
  }
 },[kind]);
 async function signIn() {
  const db=getSupabase();if(!db){setMessage(w.unavailable);return;}
  setBusy(true);
  try {
   const r=sent?await db.auth.verifyOtp({email,token:code,type:'email'}):await db.auth.signInWithOtp({email});
   if(r.error){setMessage(w.error);return;}
   if(sent){setMessage('');await load();}else{setSent(true);setMessage(w.sent);}
  } finally{setBusy(false);}
 }
 async function applyReferral() {
  const db=getSupabase();if(!db)return;
  const r=await db.rpc('apply_referral_code',{p_code:input.trim().toUpperCase()});
  setMessage(r.error?w.error:(ar?'تم تطبيق رمز الإحالة.':'Referral code applied.'));
  if(!r.error){try{localStorage.removeItem('fomo-pending-referral');}catch{}setInput('');await load();}
 }
 async function complete(id:string) {
  const db=getSupabase();if(!db)return;
  const values=results[id]||{};
  if(!checks.every(k=>typeof values[k]==='boolean')){setMessage(ar?'أكمل جميع نقاط الفحص.':'Complete every inspection check.');return;}
  const r=await db.rpc('complete_inspection',{p_case_id:id,p_checks:values,p_notes:'',p_evidence_urls:[]});
  setMessage(r.error?w.error:(ar?'تم تسجيل نتيجة الفحص.':'Inspection result recorded.'));
  if(!r.error)await load();
 }
 return <main><h1 className="text-3xl font-black mt-6">{w[kind]}</h1>
 {!uid&&loaded?<section className="panel grid gap-3"><h2>{w.signin}</h2><SocialSignIn/>
  <input className="field" type="email" placeholder={w.email} value={email} onChange={e=>setEmail(e.target.value)} />
  {sent&&<input className="field" placeholder={w.code} value={code} onChange={e=>setCode(e.target.value)} />}
  <button className="primary" disabled={busy||!email||(sent&&!code)} onClick={()=>void signIn()}>{sent?w.verify:w.send}</button>
 </section>:null}
 {message&&<p role="status" className="panel">{message}</p>}
 {uid&&kind==='rewards'&&<section className="panel grid gap-3">
  <h2>{ar?'نقاط المكافآت':'Reward points'}</h2><p className="price">{entries.reduce((n,e)=>n+e.points,0)}</p>
  <p className="muted">{ar?'النقاط ليست رصيداً نقدياً.':'Points are not a cash balance.'}</p>
  {referral&&<p>{ar?'رمز الإحالة':'Referral code'} <b dir="ltr">{referral}</b></p>}
  <input className="field" value={input} onChange={e=>setInput(e.target.value)} placeholder={ar?'رمز الإحالة':'Referral code'} />
  <button className="secondary" disabled={!input.trim()} onClick={()=>void applyReferral()}>{ar?'تطبيق الرمز':'Apply code'}</button>
  {entries.map(e=><p key={e.id} className="muted">{e.points>0?'+':''}{e.points} · {e.reason}</p>)}
 </section>}
 {uid&&kind==='wallet'&&<section className="panel"><h2>{ar?'سجل الطلبات':'Order history'}</h2>
 <p className="muted">{ar?'السحب النقدي غير متاح حالياً.':'Cash withdrawals are currently unavailable.'}</p>
 {!orders.length&&<p>{ar?'لا توجد طلبات بعد.':'No orders yet.'}</p>}
 {orders.map(o=><article className="panel" key={o.id}><p dir="ltr" className="muted">{o.id}</p>
 <p className="price">{money(o.buyer_id===uid?o.buyer_total_due_piasters:o.device_price_piasters,locale)}</p>
 <p>{label(o.order_status)} · {label(o.payment_status)}</p>
 {o.order_status==='completed'&&o.buyer_id===uid&&<DealCelebration/>}</article>)}</section>}
 {uid&&kind==='inspection'&&<section className="panel"><h2>{ar?'حالات الفحص':'Inspection cases'}</h2>
 {!cases.length&&<p>{ar?'لا توجد حالات فحص بعد.':'No inspection cases yet.'}</p>}
 {cases.map(c=><article className="panel" key={c.id}><p>{label(c.status)} {c.final_result&&label(c.final_result)}</p>
 <small dir="ltr">{c.order_id}</small>
 {commerceEnabled&&c.assigned_inspector_id===uid&&['requested','scheduled','in_progress'].includes(c.status)&&<>
  {checks.map((k,i)=><label key={k} className="block mt-2">{checkLabels[locale][i]}
   <select className="field" value={results[c.id]?.[k]===undefined?'':String(results[c.id][k])}
    onChange={e=>setResults({...results,[c.id]:{...results[c.id],[k]:e.target.value==='true'}})}>
    <option value="" disabled>{ar?'اختر النتيجة':'Select result'}</option><option value="true">{ar?'اجتاز':'Pass'}</option><option value="false">{ar?'لم يجتز':'Fail'}</option>
   </select></label>)}
  <button className="primary mt-3" onClick={()=>void complete(c.id)}>{ar?'تسجيل النتيجة':'Record result'}</button>
 </>}</article>)}</section>}
 <Link href="/" className="pill inline-block mt-5">{w.back}</Link>
 </main>;
}
