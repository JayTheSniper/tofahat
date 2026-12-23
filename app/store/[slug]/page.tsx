import { Suspense } from 'react';
import { PublicProfile } from '@/components/public-profile';

export const instant=false;
export default async function StorePage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 return <main><Suspense fallback={<p role="status">جار تحميل المتجر…</p>}><PublicProfile id={slug} byHandle/></Suspense></main>;
}
