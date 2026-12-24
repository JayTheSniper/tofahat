'use client';
import { useParams } from 'next/navigation';
import { ConnectedItemPage } from './connected-item-page';

export function ItemRoute(){
 const params=useParams<{id:string}>();
 return <ConnectedItemPage id={params.id}/>;
}
