'use client';
import { useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { words } from '@/lib/market';
type Row={id:string;title:string;status:string;is_sample:boolean;certified_at:string|null};
export function AdminPanel() {
  const locale=useLocale(),w=words[locale];
  const [rows,setRows]=useState<Row[]|null>(null);
  const [message,setMessage]=useState('');
  async function request(id?:string) {
    const db=getSupabase(); if(!db){setMessage(w.unavailable);return;}
    const {data:{session}}=await db.auth.getSession();
    if(!session){setMessage(w.signInRequired);return;}
    const headers={Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'};
    if(id) {
      const r=await fetch('/api/admin',{method:'POST',headers,body:JSON.stringify({id,status:'archived'})});
      if(!r.ok){setMessage(w.error);return;}
    }
    const r=await fetch('/api/admin',{headers});
    if(!r.ok){setRows(null);setMessage(w.error);return;}
    const data=await r.json() as {listings:Row[]};
    setRows(data.listings);setMessage('');
  }
  return <section className="panel">
    <button className="primary" onClick={()=>void request()}>{locale==='ar'?'فتح إدارة الإعلانات':'Open listing management'}</button>
    {message&&<p role="status">{message}</p>}
    {rows?.map(r=><article key={r.id} className="panel"><h3>{r.is_sample?w.catalog:r.title}</h3>
      <p>{r.is_sample?w.catalog:r.certified_at?(locale==='ar'?'معتمد':'Certified'):(locale==='ar'?'بانتظار الفحص':'Awaiting inspection')}</p>
      {!r.is_sample&&!r.certified_at&&<CertificationForm id={r.id} onDone={()=>void request()}/>}
      <button className="secondary" onClick={()=>void request(r.id)}>{locale==='ar'?'أرشفة الإعلان':'Archive listing'}</button>
    </article>)}
  </section>;
}

const checkNames=['identity','activation_lock','display','battery','cameras','body'] as const;
function CertificationForm({id,onDone}:{id:string;onDone:()=>void}){
 const ar=useLocale()==='ar';
 const labels=ar?['هوية الجهاز','قفل التنشيط','الشاشة واللمس','البطارية','الكاميرات والصوت','الهيكل وآثار السوائل']:
 ['Device identity','Activation lock','Display and touch','Battery','Cameras and audio','Body and liquid damage'];
 const [checks,setChecks]=useState<Record<string,boolean>>({}),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 async function certify(){
  const db=getSupabase();if(!db)return;
  const {data:{session}}=await db.auth.getSession();if(!session)return;
  setBusy(true);
  try{
   const r=await fetch('/api/admin',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({action:'certify',id,checks})});
   if(r.ok)onDone();else setMessage(ar?'تعذر الاعتماد.':'Certification failed.');
  }finally{setBusy(false);}
 }
 return <div className="grid gap-2"><p>{ar?'أكد نتائج الفحص الفعلي قبل الاعتماد.':'Confirm physical inspection results before certifying.'}</p>
 {checkNames.map((k,i)=><label key={k}><input type="checkbox" checked={!!checks[k]} onChange={e=>setChecks({...checks,[k]:e.target.checked})}/> {labels[i]}</label>)}
 <button className="primary" disabled={busy||!checkNames.every(k=>checks[k])} onClick={()=>void certify()}>{ar?'اعتماد الجهاز':'Certify device'}</button>
 {message&&<p role="status">{message}</p>}</div>;
}
