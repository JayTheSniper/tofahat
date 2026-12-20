'use client';
import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
type Reputation={id:string;name:string;city:string;reviewers:number;rating:number|null;community_verified:boolean;reviews:{id:string;rating:number;title:string;body:string}[]};
export function PublicProfile({id}:{id:string}){
 const ar=useLocale()==='ar',[profile,setProfile]=useState<Reputation|null>(null),[loaded,setLoaded]=useState(false);
 useEffect(()=>{const db=getSupabase();if(!db){queueMicrotask(()=>setLoaded(true));return;}
  let active=true;void db.rpc('market_reputation_v1',{p_id:id}).then(({data})=>{if(active){setProfile(data);setLoaded(true);}});
  return ()=>{active=false;};},[id]);
 if(!loaded)return <p role="status">{ar?'جار التحميل…':'Loading…'}</p>;
 if(!profile)return <p>{ar?'الملف غير متاح.':'Profile unavailable.'}</p>;
 return <section className="market-tile"><h1 dir="auto">{profile.name}</h1>
  {profile.community_verified&&<strong className="community-badge">✓ {ar?'موثّق من المجتمع':'Community verified'}</strong>}
  <p>★ {profile.rating??'—'} · {profile.reviewers} {ar?'مراجع':'reviewers'}</p>
  <p className="muted">{ar?'تُمنح شارة المجتمع تلقائياً بعد ٢٠ تقييماً إيجابياً من أشخاص مختلفين من عمليات تسليم موثقة.':'Community status requires 20 positive reviews from distinct verified handovers.'}</p>
  {profile.reviews.map(r=><article key={r.id}><p aria-label={r.rating+' / 5'}>{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</p><h3>{r.title}</h3><p dir="auto">{r.body}</p></article>)}
 </section>;
}
