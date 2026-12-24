import { Suspense } from 'react';
import type { Metadata } from 'next';
import { StoreRoute } from '@/components/store-route';
import { loadConnectedStore } from '@/lib/marketplace-graph';

export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
 const {slug}=await params,data=await loadConnectedStore(slug);
 if(!data)return {title:'المتجر غير متاح | فوموديل',robots:{index:false,follow:true}};
 const title=data.store.name+' | متاجر فوموديل',description=`${data.store.location||data.store.city} · ${data.store.completed_deliveries} عملية تسليم موثقة · ${data.items.length} منتج`;
 const image=data.items.find(item=>item.image_url)?.image_url||'https://fomodeal.com/brand/fomodeal-bell.png';
 return {title,description,openGraph:{title,description,url:`https://fomodeal.com/store/${encodeURIComponent(slug)}`,siteName:'فوموديل',images:[{url:image,alt:data.store.name}],type:'website',locale:'ar_EG'},twitter:{card:'summary_large_image',title,description,images:[image]}};
}

export const instant=false;
export default function StorePage(){
 return <Suspense fallback={<main className="connected-page"><p role="status">جار تحميل المتجر…</p></main>}><StoreRoute/></Suspense>;
}
