'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
export function VerifiedUpgrade() {
 const ar=useLocale()==='ar';
 const [status,setStatus]=useState(''),[available,setAvailable]=useState(false),[type,setType]=useState('identity'),[file,setFile]=useState<File|null>(null);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function load() {
  const db=getSupabase();if(!db)return;
  const {data:{session}}=await db.auth.getSession();if(!session)return;
  const response=await fetch('/api/monetization/kyc',{headers:{Authorization:'Bearer '+session.access_token}});
  if(!response.ok)return;
  const data=await response.json() as {application?:{status:string};uploadAvailable:boolean};
  setStatus(data.application?.status||'');setAvailable(data.uploadAvailable);
 }
 useEffect(()=>{queueMicrotask(()=>void load());},[]);
 async function submit() {
  const db=getSupabase();if(!db||!file)return;
  const {data:{session}}=await db.auth.getSession();if(!session)return;
  const form=new FormData();form.set('document',file);form.set('type',type);setBusy(true);setMessage('');
  try{const response=await fetch('/api/monetization/kyc',{method:'POST',headers:{Authorization:'Bearer '+session.access_token},body:form});
   if(!response.ok)throw Error();setFile(null);setMessage(ar?'أُرسل المستند للمراجعة.':'Document submitted for review.');await load();
  }catch{setMessage(ar?'تعذر إرسال المستند.':'Could not submit the document.');}finally{setBusy(false);}
 }
 return <section className="panel commerce-checkout">
  <h2><BadgeCheck size={21}/> FomoDeal Verified</h2>
  <p>{ar?'أرسل الهوية أو السجل التجاري للمراجعة ثم فعّل الاشتراك.':'Submit an ID or business license for review, then activate the subscription.'}</p>
  {status&&<p className="muted">{ar?'حالة المراجعة':'Review status'} · {status}</p>}
  {available?<><label>{ar?'نوع المستند':'Document type'}<select className="field" value={type} onChange={e=>setType(e.target.value)}>
   <option value="identity">{ar?'هوية':'Identity'}</option><option value="business">{ar?'سجل تجاري':'Business license'}</option></select></label>
   <label>{ar?'صورة المستند':'Document image'}<input className="field" type="file" accept="image/jpeg,image/png" onChange={e=>setFile(e.target.files?.[0]||null)}/></label>
   <button className="secondary" disabled={!file||busy} onClick={()=>void submit()}>{ar?'أرسل للمراجعة':'Submit for review'}</button></>:
   <p className="muted">{ar?'رفع مستندات التوثيق غير مهيأ حالياً.':'Document uploads are not configured yet.'}</p>}
  <Link className="primary" href="/billing?kind=verified">{ar?'اشترك في التوثيق':'Subscribe to verification'}</Link>
  {message&&<p role="status">{message}</p>}
 </section>;
}
