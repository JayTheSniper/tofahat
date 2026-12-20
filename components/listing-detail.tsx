'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { money, words, type Listing } from '@/lib/market';
import { useLocale } from './site';
import { StartAuction } from './start-auction';
export function ListingDetail({id}:{id:string}) {
  const locale=useLocale(), w=words[locale];
  const [item,setItem]=useState<Listing|null>(null);
  const [done,setDone]=useState(false);
  useEffect(()=>{
    const db=getSupabase();
    if(!db || !/^[0-9a-f-]{36}$/i.test(id)) {queueMicrotask(()=>setDone(true));return;}
    let active=true;
    void (async()=>{
      const {data}=await db.from('listings').select('id,title,model,city,condition,price_piasters,image_url,is_sample,seller_type,certified_at').eq('id',id).eq('status','active').or('is_sample.eq.true,certified_at.not.is.null').maybeSingle();
      if(!active)return;
      setItem(data as Listing|null);setDone(true);
    })();
    return ()=>{active=false;};
  },[id]);
  return <main className="panel"><Link href="/">{w.back}</Link>
    {!done?<p>{w.loading}</p>:!item?<p>{w.noResults}</p>:<>
      <h1 className="text-2xl font-black">{item.is_sample?item.model:item.title}</h1><p>{item.is_sample?w.catalog:w.published}</p>
      {!item.is_sample&&<p className="price">{money(item.price_piasters,locale)}</p>}
      {!item.is_sample&&<StartAuction listingId={item.id}/>}
      <Link href="/" className="pill inline-block">{w.market}</Link>
    </>}
  </main>;
}
