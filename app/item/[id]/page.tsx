import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ItemRoute } from '@/components/item-route';
import { loadConnectedItem } from '@/lib/marketplace-graph';

export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata>{
 const {id}=await params,item=await loadConnectedItem(id);
 if(!item)return {title:'المنتج غير متاح | فوموديل',robots:{index:false,follow:true}};
 const title=item.title+' | فوموديل',description=`${item.store_name} · ${item.location||item.city} · ${new Intl.NumberFormat('ar-EG',{style:'currency',currency:item.currency,maximumFractionDigits:0}).format(item.price_piasters/100)}`;
 const image=item.image_url||'https://fomodeal.com/brand/fomodeal-bell.png';
 return {title,description,openGraph:{title,description,url:`https://fomodeal.com/item/${encodeURIComponent(id)}`,siteName:'فوموديل',images:[{url:image,alt:item.title}],type:'website',locale:'ar_EG'},twitter:{card:'summary_large_image',title,description,images:[image]}};
}

export default function ItemPage(){
 return <Suspense fallback={<main className="connected-page"><p role="status">جار تحميل المنتج…</p></main>}><ItemRoute/></Suspense>;
}
