'use client';
import { useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, Package } from 'lucide-react';
import { ShareButton } from './share-button';
import { useLocale } from './site';
import { money } from '@/lib/market';

export type StockListing={id:string;title:string;city:string;image_url:string;video_url?:string|null;price_piasters:number};
export function StockStage({listing,active,boosted=false}:{listing:StockListing;active:boolean;boosted?:boolean}){
 const locale=useLocale(),ar=locale==='ar',video=useRef<HTMLVideoElement>(null);
 useEffect(()=>{const el=video.current;if(!el)return;if(active)void el.play().catch(()=>{});else el.pause();},[active]);
 return <article className={'stage-slide stock-stage '+(active?'is-active':'')} aria-label={listing.title} inert={!active}>
  <div className="stage-media" aria-hidden="true">
   <div className="stage-photo-blur" style={{backgroundImage:`url(${JSON.stringify(listing.image_url)})`}}/>
   <div className="stage-photo-motion">{listing.video_url?<video ref={video} src={listing.video_url} poster={listing.image_url} muted playsInline loop preload={active?'metadata':'none'}/>:
    <Image src={listing.image_url} alt="" fill className="stage-product-photo" sizes="100vw" unoptimized/>}</div>
  </div>
  <div className="stage-shade" aria-hidden="true"/>
  <div className="stage-top-meta">{boosted&&<span className="stage-chip stage-boost-chip">⚡ FomoDeal Boost</span>}<span className="stage-chip"><Package size={15}/>{ar?'متاح للشراء':'In stock'}</span></div>
  <div className="stock-stage-content"><small>{listing.city}</small><h2>{listing.title}</h2><strong>{money(listing.price_piasters,locale)}</strong>
   <div><Link className="stage-bid" href={'/listing/'+listing.id}>{ar?'شاهد المنتج':'View item'} <ArrowUpRight size={18}/></Link>
    <ShareButton path={'/listing/'+listing.id} title={listing.title} shareText={ar?'شاهد هذا المنتج على فوموديل':'See this item on FomoDeal'}/></div>
  </div>
 </article>;
}
