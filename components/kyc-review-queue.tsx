'use client';
import { useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
type Application={id:string;user_id:string;document_type:string;created_at:string};
export function KycReviewQueue() {
 const ar=useLocale()==='ar';const [items,setItems]=useState<Application[]|null>(null),[message,setMessage]=useState('');
 async function headers() {
  const db=getSupabase();if(!db)return null;const {data:{session}}=await db.auth.getSession();
  return session?{Authorization:'Bearer '+session.access_token}:null;
 }
 async function load(){
  const h=await headers();if(!h){setMessage(ar?'سجّل الدخول.':'Sign in first.');return;}
  const r=await fetch('/api/monetization/kyc-review',{headers:h});
  if(!r.ok){setMessage(ar?'قائمة المراجعة غير متاحة.':'Review queue unavailable.');return;}
  setItems((await r.json() as {applications:Application[]}).applications);setMessage('');
 }
 async function view(id:string) {
  const h=await headers();if(!h)return;
  const r=await fetch('/api/monetization/kyc-review?document='+id,{headers:h});
  if(!r.ok){setMessage(ar?'تعذر فتح المستند.':'Could not open document.');return;}
  const url=URL.createObjectURL(await r.blob());window.open(url,'_blank','noopener,noreferrer');window.setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 async function review(id:string,status:string) {
  const h=await headers();if(!h)return;
  const r=await fetch('/api/monetization/kyc-review',{method:'POST',headers:{...h,'Content-Type':'application/json'},body:JSON.stringify({id,status})});
  if(r.ok)await load();else setMessage(ar?'تعذر حفظ المراجعة.':'Review could not be saved.');
 }
 return <section className="panel"><h2>{ar?'مراجعة توثيق فوموديل':'FomoDeal Verified review'}</h2>
  <button className="secondary" onClick={()=>void load()}>{ar?'افتح الطلبات':'Open review queue'}</button>
  {items?.map(item=><article key={item.id} className="commerce-review-row"><strong>{item.document_type} · {item.user_id.slice(0,8)}</strong>
   <button className="pill" onClick={()=>void view(item.id)}>{ar?'عرض المستند':'View document'}</button>
   <button className="primary" onClick={()=>void review(item.id,'approved')}>{ar?'موافقة':'Approve'}</button>
   <button className="secondary" onClick={()=>void review(item.id,'rejected')}>{ar?'رفض':'Reject'}</button></article>)}
  {items?.length===0&&<p>{ar?'لا توجد طلبات معلقة.':'No pending applications.'}</p>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
