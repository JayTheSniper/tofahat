'use client';
import Link from 'next/link';
import Image from 'next/image';
import { ShareButton } from './share-button';
import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { money, words, type Listing } from '@/lib/market';
import { useLocale } from './site';
import { StartAuction } from './start-auction';
import dynamic from 'next/dynamic';
import { recordInterest } from '@/lib/interest-signals';
import type { MarketCategory } from '@/lib/market-categories';
const ActionDialog=dynamic(()=>import('./checkout-dialog').then(m=>m.ActionDialog));
export function ListingDetail({id}:{id:string}) {
  const locale=useLocale(), w=words[locale];
  const [item,setItem]=useState<Listing|null>(null);
  const [done,setDone]=useState(false);
  const [action,setAction]=useState<'buy'|'offer'|null>(null);
  useEffect(()=>{
    const db=getSupabase();
    if(!db || !/^[0-9a-f-]{36}$/i.test(id)) {queueMicrotask(()=>setDone(true));return;}
    let active=true;
    void (async()=>{
      const {data}=await db.from('listings').select('id,title,model,city,condition,price_piasters,image_url,is_sample,seller_type,certified_at').eq('id',id).eq('status','active').or('is_sample.eq.true,certified_at.not.is.null,seller_type.eq.merchant').maybeSingle();
      if(!active)return;
      if(data?.title){
       const raw=String(data.model||'').toLowerCase();
       const category=(raw.includes('iphone')||raw.includes('phone')?'phones':raw.includes('ipad')||raw.includes('mac')||raw.includes('computer')?'computers':raw.includes('audio')||raw.includes('headphone')?'audio':'electronics') as MarketCategory;
       recordInterest(category,String(data.title));
      }
      setItem(data as Listing|null);setDone(true);
    })();
    return ()=>{active=false;};
  },[id]);
  return <main className="panel"><Link href="/">{w.back}</Link>
    {!done?<p>{w.loading}</p>:!item?<p>{w.noResults}</p>:<>
      {!item.is_sample&&item.image_url&&<Image src={item.image_url} width={480} height={360} alt={item.title} unoptimized style={{maxWidth:"100%",height:"auto",borderRadius:16}}/>}
      <h1 className="text-2xl font-black">{item.is_sample?item.model:item.title}</h1><p>{item.is_sample?w.catalog:w.published}</p>
      {!item.is_sample&&<p className="price">{money(item.price_piasters,locale)}</p>}
      {!item.is_sample&&<ShareButton path={'/listing/'+item.id} title={item.title} shareText={locale==='ar'?'شاهد المنتج على فوموديل ⚡':'See this FomoDeal listing ⚡'}/>}
      {!item.is_sample&&<div className="actions"><button className="primary" onClick={()=>setAction('buy')}>{w.buy}</button>
       <button className="secondary" onClick={()=>setAction('offer')}>{w.offer}</button></div>}
      {action&&<ActionDialog item={item} action={action} close={()=>setAction(null)}/>}
      {!item.is_sample&&<StartAuction listingId={item.id}/>}
      <Link href="/" className="pill inline-block">{w.market}</Link>
    </>}
  </main>;
}
