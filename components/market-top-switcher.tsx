'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type {Locale} from '@/lib/market';
export function MarketTopSwitcher({locale}:{locale:Locale}){const path=usePathname(),ar=locale==='ar';return <nav className="market-top-switcher" aria-label={ar?'التنقل بين السوق والصفقات':'Market navigation'}><Link href="/market" aria-current={path==='/market'?'page':undefined}>{ar?'السوق':'Market'}</Link><Link href="/drops" aria-current={path==='/drops'?'page':undefined}>{ar?'حدث سبوبة ⚡':'SBOBA Flash ⚡'}</Link></nav>}
export function HomeCategoryLinks({locale}:{locale:Locale}){const path=usePathname(),ar=locale==='ar';if(path!=='/')return null;return <nav className="market-top-switcher home-category-links" aria-label={ar?'فئات السوق':'Market categories'}><Link href="/market">{ar?'السوق الحي ⚡':'Live market ⚡'}</Link><Link href="/category/phones">{ar?'الهواتف':'Phones'}</Link><Link href="/category/accessories">{ar?'الإكسسوارات':'Accessories'}</Link><Link href="/category/watches">{ar?'الساعات':'Watches'}</Link><Link href="/category/fragrances">{ar?'العطور':'Fragrances'}</Link><Link href="/drops">{ar?'حدث سبوبة ⚡':'SBOBA Flash ⚡'}</Link></nav>}
