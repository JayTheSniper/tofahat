import { Suspense } from 'react';
import type { Metadata } from 'next';
import { StoreRoute } from '@/components/store-route';
import { loadConnectedStore } from '@/lib/marketplace-graph';

export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
 const {slug}=await params,data=await loadConnectedStore(slug);
 if(!data)return {title:'المتجر غير متاح | سبوبة',robots:{index:false,follow:true}};
 const title=data.store.name+' | متاجر سبوبة',description=`${data.store.location||data.store.city} · ${data.store.completed_deliveries} عملية تسليم موثقة · ${data.items.length} منتج`;
 const image=data.items.find(item=>item.image_url)?.image_url||'https://sboba.com/brand/app-icon-yellow.png';
 return {title,description,openGraph:{title,description,url:`https://sboba.com/store/${encodeURIComponent(slug)}`,siteName:'سبوبة',images:[{url:image,alt:data.store.name}],type:'website',locale:'ar_EG'},twitter:{card:'summary_large_image',title,description,images:[image]}};
}

export const instant=false;
export default function StorePage(){
 return <Suspense fallback={<main className="connected-page"><p role="status">جار تحميل المتجر…</p></main>}><StoreRoute/></Suspense>;
}
