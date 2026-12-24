import { Suspense } from 'react';
import type { Metadata } from 'next';
import { CategoryRoute } from '@/components/category-route';
const categoryLabels:Record<string,string>={phones:'الهواتف',accessories:'الإكسسوارات',watches:'الساعات',fragrances:'العطور',sale:'عروض SALE',computers:'أجهزة الكمبيوتر',audio:'الصوتيات',gaming:'الألعاب',electronics:'الإلكترونيات'};
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
 const {slug}=await params,label=categoryLabels[slug];
 if(!label)return {title:'الفئة غير متاحة | سبوبة',robots:{index:false,follow:true}};
 const title=label+' | السوق · سبوبة',description=`تصفّح ${label} وقارن المنتجات والمتاجر على سبوبة.`;
 return {title,description,openGraph:{title,description,url:`https://sboba.com/category/${encodeURIComponent(slug)}`,siteName:'سبوبة',images:['https://sboba.com/brand/app-icon-yellow.png'],locale:'ar_EG',type:'website'},twitter:{card:'summary_large_image',title,description,images:['https://sboba.com/brand/app-icon-yellow.png']}};
}
export default function CategoryPage(){return <Suspense fallback={<main className="booking-explorer"><p>جار تحميل المنتجات…</p></main>}><CategoryRoute/></Suspense>;}
