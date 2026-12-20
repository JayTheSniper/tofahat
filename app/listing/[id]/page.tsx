import { Suspense } from 'react';
import { ListingDetail } from '@/components/listing-detail';
export default function Page({params}: {params:Promise<{id:string}>}) {
  return <Suspense fallback={<p>…</p>}><Detail params={params} /></Suspense>;
}
async function Detail({params}: {params:Promise<{id:string}>}) {
  const {id}=await params;
  return <ListingDetail id={id} />;
}
