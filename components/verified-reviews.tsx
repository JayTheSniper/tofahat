'use client';
import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { words } from '@/lib/market';
type Review={id:string;title:string;body:string;rating:number};
export function VerifiedReviews() {
  const locale=useLocale(), w=words[locale];
  const [reviews,setReviews]=useState<Review[]>([]);
  useEffect(()=>{
    const db=getSupabase(); if(!db)return;
    let active=true;
    void db.from('reviews').select('id,title,body,rating').eq('verified_handover',true)
      .eq('moderation_status','published').eq('rating',5).order('created_at',{ascending:false}).limit(6)
      .then(({data})=>{if(active && data)setReviews(data as Review[]);});
    return ()=>{active=false;};
  },[]);
  if(!reviews.length)return null;
  return <section className="panel"><h2>{w.reviews}</h2><div className="grid">{reviews.map(r=>
    <article key={r.id}><p aria-label="5 / 5">★★★★★</p><h3 dir="auto">{r.title}</h3><p dir="auto">{r.body}</p><small>{w.verified}</small></article>
  )}</div></section>;
}
