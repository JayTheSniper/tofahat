import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PublicProfile } from '@/components/public-profile';

export default function Page({params}:{params:Promise<{handle:string}>}){
 return <main><Suspense fallback={<p role="status">…</p>}><Profile params={params}/></Suspense></main>;
}
async function Profile({params}:{params:Promise<{handle:string}>}){
 const {handle}=await params;
 const clean=handle.replace(/^@/,'');
 if(!/^[a-z0-9][a-z0-9._-]{2,31}$/i.test(clean))notFound();
 return <PublicProfile id={clean.toLowerCase()} byHandle/>;
}
