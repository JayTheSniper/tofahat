'use client';
import { usePathname } from 'next/navigation';
import type { Locale } from '@/lib/market';
import { ShareButton } from './share-button';

export function RouteShareButton({locale}:{locale:Locale}){
 const pathname=usePathname()||'/';
 return <div className="route-share-button"><ShareButton path={pathname} shareText={locale==='ar'?'شارك فوموديل مع من تحب':'Share FomoDeal with someone'}/></div>;
}
