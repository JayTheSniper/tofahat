'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { UserRound } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
type Reputation={id:string;name:string;city:string;avatar_url:string|null;reviewers:number;rating:number|null;community_verified:boolean;reviews:{id:string;rating:number;title:string;body:string}[]};
export function PublicProfile({id}:{id:string}){
 const ar=useLocale()==='ar',[profile,setProfile]=useState<Reputation|null>(null),[loaded,setLoaded]=useState(false);
 useEffect(()=>{const db=getSupabase();if(!db){queueMicrotask(()=>setLoaded(true));return;}
  let active=true;void db.rpc('market_reputation_v1',{p_id:id}).then(({data})=>{if(active){setProfile(data);setLoaded(true);}});
  return ()=>{active=false;};},[id]);
 if(!loaded)return <p role="status">{ar?'جار التحميل…':'Loading…'}</p>;
 if(!profile)return <p>{ar?'الملف غير متاح.':'Profile unavailable.'}</p>;
 return <section className="market-tile public-profile-card"><div className="public-profile-heading">{profile.avatar_url?<Image className="profile-avatar" src={profile.avatar_url} alt={ar?'صورة '+profile.name:'Photo of '+profile.name} width={88} height={88} unoptimized/>:<span className="profile-avatar-empty"><UserRound size={34}/></span>}<div><h1 dir="auto">{profile.name}</h1>{profile.community_verified&&<strong className="community-badge">✓ {ar?'موثوق بتقييمات العملاء':'Trusted by buyers'}</strong>}</div></div>
  <p>★ {profile.rating??'—'} · {profile.reviewers} {ar?'مراجع':'reviewers'}</p>
  <p className="muted">{ar?'تُمنح شارة ثقة المشترين بعد ٢٠ تقييماً إيجابياً من أشخاص مختلفين بعد تسليم موثق. وهي منفصلة عن توثيق الهوية.':'The buyer trust badge requires 20 positive reviews from distinct verified handovers. It is separate from identity verification.'}</p>
  {profile.reviews.map(r=><article key={r.id}><p aria-label={r.rating+' / 5'}>{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</p><h3>{r.title}</h3><p dir="auto">{r.body}</p></article>)}
 </section>;
}
