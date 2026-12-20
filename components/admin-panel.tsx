'use client';
import { useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { words } from '@/lib/market';
type Row={id:string;title:string;status:string;is_sample:boolean};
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
      <p>{r.is_sample?w.catalog:w.published}</p>
      <button className="secondary" onClick={()=>void request(r.id)}>{locale==='ar'?'أرشفة الإعلان':'Archive listing'}</button>
    </article>)}
  </section>;
}
