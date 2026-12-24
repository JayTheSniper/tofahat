'use client';
import { useParams } from 'next/navigation';
import { ConnectedStorePage } from './connected-store-page';

export function StoreRoute(){
 const params=useParams<{slug:string}>();
 return <ConnectedStorePage slug={params.slug}/>;
}
