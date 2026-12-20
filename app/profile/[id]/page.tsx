import { Suspense } from 'react';
import { PublicProfile } from '@/components/public-profile';
export default function Page({params}:{params:Promise<{id:string}>}){
 return <main><Suspense fallback={<p>…</p>}><Profile params={params}/></Suspense></main>;
}
async function Profile({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 return <PublicProfile id={id}/>;
}
