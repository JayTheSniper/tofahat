'use client';
import { useSearchParams } from 'next/navigation';
import { OffersPanel } from './offers-panel';

export function OffersRoute(){
 const product=useSearchParams().get('product')||'';
 return <OffersPanel initialDraft={product}/>;
}
