'use client';
import { useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
type Dashboard={providers:Array<{id:string;category:string;status:string}>;
 kpi:{orders:number;paid:number;completed:number;gmv:number;shippingHours:number|null}};
export function ProviderDashboard(){
 const ar=useLocale()==='ar', [data,setData]=useState<Dashboard|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 async function load(){
  const db=getSupabase();if(!db)return;const {data:{session}}=await db.auth.getSession();
  if(!session){setMessage(ar?'سجّل الدخول أولاً.':'Sign in first.');return;}
  setBusy(true);setMessage('');
  try{const r=await fetch('/api/monetization/admin',{headers:{Authorization:'Bearer '+session.access_token},cache:'no-store'});
   if(!r.ok)throw Error();setData(await r.json() as Dashboard);
  }catch{setMessage(ar?'تعذر تحميل مؤشرات الإدارة.':'Admin metrics unavailable.');}finally{setBusy(false);}
 }
 return <section className="panel commerce-checkout"><h2>{ar?'البوابات والشحن والمؤشرات':'Providers & KPIs'}</h2>
  <button className="secondary" disabled={busy} onClick={()=>void load()}>{ar?'تحديث الحالة':'Refresh status'}</button>
  {message&&<p role="status">{message}</p>}
  {data&&<><div className="provider-grid">
   <article><strong>GMV · EGP</strong>{(data.kpi.gmv/100).toLocaleString()}</article>
   <article><strong>{ar?'تحويل الدفع':'Paid conversion'}</strong>{data.kpi.orders?(100*data.kpi.paid/data.kpi.orders).toFixed(1):'0'}%</article>
   <article><strong>{ar?'متوسط التسليم بالساعات':'Average handover hours'}</strong>{data.kpi.shippingHours?.toFixed(1)??'—'}</article>
   <article><strong>{ar?'تسليم مكتمل':'Completed handovers'}</strong>{data.kpi.completed}</article>
  </div><div className="provider-grid">{data.providers.map(p=><article key={p.id}><strong>{p.id}</strong><small>{p.category} · {p.status.replaceAll('_',' ')}</small></article>)}</div></>}
 </section>;
}
