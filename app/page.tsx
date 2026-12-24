'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { BadgeCheck, Heart, Home as HomeIcon, MessageCircle, QrCode, Search, Store, UserRound, X } from 'lucide-react';
import { MuseCommerceThread } from '@/components/muse-commerce-thread';
import { getSupabase } from '@/lib/supabase';

type Category = 'all' | 'live' | 'phones' | 'watches' | 'perfume' | 'sale';
type Product = {
  id: string;
  titleAr: string;
  titleEn: string;
  sellerAr: string;
  sellerEn: string;
  price: number;
  currency: 'EGP' | 'SAR' | 'AED';
  category: Exclude<Category, 'all' | 'live'>;
  emoji: string;
  background: string;
  live: boolean;
  viewers: string;
  sellerMark: string;
  tagAr: string;
  tagEn: string;
  demo?: boolean;
  imageUrl?: string;
  verified?: boolean;
};

const products: Product[] = [
  { id: 'sample-iphone-15-pro', titleAr: 'iPhone 15 Pro · 256 جيجابايت', titleEn: 'iPhone 15 Pro · 256 GB', sellerAr: 'تك مارت', sellerEn: 'TechMart', price: 43990, currency: 'EGP', category: 'phones', emoji: '📱', background: 'linear-gradient(145deg,#202d45,#7387a2 52%,#d9e3e8)', live: true, viewers: '1.2K', sellerMark: 'ت', tagAr: 'مباشر الآن', tagEn: 'Live now' },
  { id: 'sample-airpods-pro', titleAr: 'AirPods Pro · الجيل الثاني', titleEn: 'AirPods Pro · 2nd gen', sellerAr: 'تك مارت', sellerEn: 'TechMart', price: 7999, currency: 'EGP', category: 'sale', emoji: '🎧', background: 'linear-gradient(145deg,#e4dfd3,#faf9f5 58%,#b9c4c9)', live: true, viewers: '759', sellerMark: 'ت', tagAr: 'خصم مباشر', tagEn: 'Live deal' },
  { id: 'sample-watch-bostan', titleAr: 'Apple Watch Series 9', titleEn: 'Apple Watch Series 9', sellerAr: 'تك مارت', sellerEn: 'TechMart', price: 14990, currency: 'EGP', category: 'watches', emoji: '⌚', background: 'linear-gradient(145deg,#3b2524,#9f6651 55%,#e4b894)', live: false, viewers: '216', sellerMark: 'ت', tagAr: 'الأكثر مشاهدة', tagEn: 'Popular' },
  { id: 'sample-fragrance-bostan', titleAr: 'عطر فاخر · إصدار محدود', titleEn: 'Signature fragrance · limited', sellerAr: 'أجهزة دبي', sellerEn: 'Dubai Devices', price: 1899, currency: 'EGP', category: 'perfume', emoji: '🧴', background: 'linear-gradient(145deg,#34243e,#a67ab1 55%,#e9d5a6)', live: false, viewers: '91', sellerMark: 'د', tagAr: 'اكتشاف جديد', tagEn: 'New find' },
  { id: 'sample-galaxy-s24-riyadh', titleAr: 'Samsung Galaxy S24 · 256 جيجابايت', titleEn: 'Samsung Galaxy S24 · 256 GB', sellerAr: 'تقنية الرياض', sellerEn: 'Riyadh Tech', price: 3299, currency: 'SAR', category: 'phones', emoji: '📱', background: 'linear-gradient(145deg,#1e2833,#4d6f75 55%,#9daeb0)', live: true, viewers: '482', sellerMark: 'ر', tagAr: 'مباشر الآن', tagEn: 'Live now' },
  { id: 'sample-macbook-air-dubai', titleAr: 'MacBook Air · M3', titleEn: 'MacBook Air · M3', sellerAr: 'أجهزة دبي', sellerEn: 'Dubai Devices', price: 4999, currency: 'AED', category: 'sale', emoji: '💻', background: 'linear-gradient(145deg,#31313d,#9997a8 55%,#ebe7df)', live: false, viewers: '304', sellerMark: 'د', tagAr: 'عرض اليوم', tagEn: 'Today’s deal' },
  { id: 'sample-anker-bundle', titleAr: 'مجموعة Anker للشحن السريع', titleEn: 'Anker fast charging bundle', sellerAr: 'مدينتي موبايل', sellerEn: 'Madinaty Mobile', price: 1099, currency: 'EGP', category: 'sale', emoji: '🔌', background: 'linear-gradient(145deg,#23323b,#668691 55%,#d8e7e5)', live: false, viewers: '143', sellerMark: 'م', tagAr: 'وفّر ٣٣٪', tagEn: 'Save 33%' },
  { id: 'sample-iphone-16-madinaty', titleAr: 'iPhone 16 · 128 جيجابايت', titleEn: 'iPhone 16 · 128 GB', sellerAr: 'مدينتي موبايل', sellerEn: 'Madinaty Mobile', price: 51990, currency: 'EGP', category: 'phones', emoji: '📱', background: 'linear-gradient(145deg,#2e2643,#9783c8 55%,#eee3ef)', live: false, viewers: '527', sellerMark: 'م', tagAr: 'وصل حديثاً', tagEn: 'Just arrived' },
];

const filterOptions: Array<{ id: Category; ar: string; en: string }> = [
  { id: 'all', ar: 'الكل', en: 'All' }, { id: 'live', ar: 'مباشر', en: 'Live' },
  { id: 'phones', ar: 'موبايلات', en: 'Phones' }, { id: 'watches', ar: 'ساعات', en: 'Watches' },
  { id: 'perfume', ar: 'عطور', en: 'Perfume' }, { id: 'sale', ar: 'تخفيضات', en: 'Sale' },
];

export default function Home() {
  const router = useRouter();
  const pathname = usePathname();
  const [language, setLanguage] = useState<'ar' | 'en'>('ar');
  const [category, setCategory] = useState<Category>('all');
  const [feedProducts, setFeedProducts] = useState(products);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantNotice, setAssistantNotice] = useState('');
  const [liked, setLiked] = useState<string[]>([]);
  const closeButton = useRef<HTMLButtonElement>(null);
  const ar = language === 'ar';

  useEffect(() => {
    const bootKey = 'fomodeal-ar-first-load-v1';
    let next: 'ar' | 'en' = 'ar';
    try {
      const firstLoad = !window.sessionStorage.getItem(bootKey);
      next = firstLoad ? 'ar' : window.localStorage.getItem('tofahat-locale') === 'en' ? 'en' : 'ar';
      if (firstLoad) {
        window.localStorage.setItem('tofahat-locale', 'ar');
        window.sessionStorage.setItem(bootKey, '1');
      }
    } catch { next = 'ar'; }
    const timer = window.setTimeout(() => {
      const button = document.querySelector<HTMLButtonElement>('.locale-toggle-pill');
      const currentIsEnglish = button?.getAttribute('aria-label') === 'التبديل إلى العربية';
      if (button && currentIsEnglish !== (next === 'en')) button.click();
      document.documentElement.lang = next;
      document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
      setLanguage(next);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!assistantOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setAssistantOpen(false); };
    window.addEventListener('keydown', closeOnEscape);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', closeOnEscape); };
  }, [assistantOpen]);

  useEffect(() => {
    const db = getSupabase();
    if (!db) return;
    let active = true;
    async function loadProducts() {
      const columns = 'id,owner_id,title,model,price_piasters,currency,market_category,image_url,image_urls,listing_tier,original_price_piasters,certified_at';
      const result = await db!.from('listings').select(columns).eq('status', 'active').eq('is_sample', false).order('created_at', { ascending: false }).limit(48);
      let rows = (result.data || []) as unknown as Array<Record<string, unknown>>;
      if (result.error) {
        const fallback = await db!.from('listings').select('id,owner_id,title,model,price_piasters,currency,market_category,image_url,listing_tier,certified_at').eq('status', 'active').eq('is_sample', false).order('created_at', { ascending: false }).limit(48);
        rows = (fallback.data || []) as unknown as Array<Record<string, unknown>>;
      }
      if (!active || !rows.length) return;
      const owners = [...new Set(rows.map(row => String(row.owner_id || '')).filter(Boolean))].slice(0, 24);
      const reputations = await Promise.all(owners.map(async owner => {
        try {
          const { data } = await db!.rpc('market_reputation_v1', { p_id: owner });
          return [owner, (data || null) as { name?: string; community_verified?: boolean } | null] as const;
        } catch { return [owner, null] as const; }
      }));
      let liveCounts: Record<string, number> = {};
      try {
        const response = await fetch('/api/agent/live-auctions', { cache: 'no-store' });
        if (response.ok) {
          const data = await response.json() as { auctions?: Array<{ listing_id?: string; bidder_count?: number }> };
          liveCounts = Object.fromEntries((data.auctions || []).filter(item => item.listing_id).map(item => [String(item.listing_id), Math.max(0, Number(item.bidder_count) || 0)]));
        }
      } catch { /* Listings still load when live auction counts are unavailable. */ }
      const profileMap = new Map(reputations);
      const backgrounds: Record<string, string> = {
        phones: 'linear-gradient(145deg,#202d45,#7387a2 52%,#d9e3e8)',
        watches: 'linear-gradient(145deg,#3b2524,#9f6651 55%,#e4b894)',
        perfume: 'linear-gradient(145deg,#34243e,#a67ab1 55%,#e9d5a6)',
        sale: 'linear-gradient(145deg,#26323d,#718592 55%,#d8e1df)',
      };
      const mapped = rows.flatMap(row => {
        const id = String(row.id || ''), ownerId = String(row.owner_id || ''), title = String(row.title || row.model || 'Product');
        const price = Number(row.price_piasters);
        if (!id || !Number.isFinite(price) || price < 1) return [];
        const text = `${title} ${String(row.model || '')}`.toLocaleLowerCase();
        const originalPrice = Number(row.original_price_piasters);
        const hasDiscount = Number.isFinite(originalPrice) && originalPrice > price;
        const categoryValue = String(row.market_category || '');
        const productCategory: Product['category'] = /watch|ساعة|ساعات/.test(text) ? 'watches' : /perfume|fragrance|عطر|عطور/.test(text) ? 'perfume' : hasDiscount ? 'sale' : categoryValue === 'phones' ? 'phones' : 'sale';
        const live = Object.prototype.hasOwnProperty.call(liveCounts, id);
        const profile = profileMap.get(ownerId);
        const currencyValue = String(row.currency || 'EGP').toUpperCase();
        const currency: Product['currency'] = currencyValue === 'SAR' ? 'SAR' : currencyValue === 'AED' ? 'AED' : 'EGP';
        const emoji = /airpods|headphone|سماعة|سماعات/.test(text) ? '🎧' : /watch|ساعة|ساعات/.test(text) ? '⌚' : /macbook|laptop|حاسب|كمبيوتر/.test(text) ? '💻' : /perfume|fragrance|عطر/.test(text) ? '🧴' : /iphone|phone|samsung|هاتف|آيفون|موبايل/.test(text) ? '📱' : '🛍️';
        const imageUrls = Array.isArray(row.image_urls) ? row.image_urls : [];
        return [{
          id, titleAr: title, titleEn: title, sellerAr: profile?.name || 'متجر موثق', sellerEn: profile?.name || 'Verified store',
          price: price / 100, currency, category: productCategory, emoji, background: backgrounds[productCategory], live,
          viewers: new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(liveCounts[id] || 0),
          sellerMark: (profile?.name || 'S').slice(0, 1), tagAr: live ? 'مباشر الآن' : hasDiscount ? 'عرض اليوم' : 'وصل حديثاً',
          tagEn: live ? 'Live now' : hasDiscount ? 'Today’s deal' : 'Just arrived', demo: false,
          imageUrl: String(row.image_url || imageUrls[0] || ''), verified: Boolean(row.certified_at || profile?.community_verified),
        } satisfies Product];
      });
      if (active && mapped.length) setFeedProducts(mapped);
    }
    void loadProducts().catch(() => { /* Keep the sample feed when the live catalog cannot load. */ });
    return () => { active = false; };
  }, []);

  function toggleLanguage() {
    const next: 'ar' | 'en' = ar ? 'en' : 'ar';
    setLanguage(next);
    try { window.localStorage.setItem('tofahat-locale', next); } catch { /* The page still switches when storage is unavailable. */ }
    document.documentElement.lang = next;
    document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
    const button = document.querySelector<HTMLButtonElement>('.locale-toggle-pill');
    const currentIsEnglish = button?.getAttribute('aria-label') === 'التبديل إلى العربية';
    if (button && currentIsEnglish !== (next === 'en')) button.click();
  }

  async function createBuyerRequest(details: { title: string; city: string; budget: number; currency: 'EGP' | 'SAR' }): Promise<boolean> {
    setAssistantNotice('');
    const db = getSupabase();
    const sessionResult = db ? await db.auth.getSession() : null;
    const session = sessionResult?.data.session;
    if (!session) {
      try { window.sessionStorage.setItem('fomo-offer-draft', details.title); } catch { /* Continue to the request form. */ }
      setAssistantOpen(false);
      router.push('/offers?product=' + encodeURIComponent(details.title));
      return false;
    }
    try {
      const response = await fetch('/api/requests', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: details.title.trim(), city: details.city.trim(), budget: details.budget, currency: details.currency }),
      });
      if (!response.ok) {
        setAssistantNotice(ar ? 'تعذر نشر طلبك الآن. راجع المدينة والميزانية وحاول مرة أخرى.' : 'Your request could not be posted. Check the city and budget, then try again.');
        return false;
      }
      setAssistantOpen(false);
      router.push('/offers');
      return true;
    } catch {
      setAssistantNotice(ar ? 'تعذر الاتصال. حاول مرة أخرى.' : 'Connection failed. Please try again.');
      return false;
    }
  }

  const visibleProducts = feedProducts.filter(product => {
    if (category === 'all') return true;
    if (category === 'live') return product.live;
    return product.category === category;
  });
  const money = (product: Product) => new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US', { style: 'currency', currency: product.currency, maximumFractionDigits: 0 }).format(product.price);

  return <main className="wf-home" dir={ar ? 'rtl' : 'ltr'}>
    <header className="wf-header">
      <Link className="wf-brand" href="/" aria-label={ar ? 'فوموديل، الرئيسية' : 'FomoDeal home'}>
        <Image src="/brand/app-icon-yellow.png" alt="" width={38} height={38} priority />
        <span>{ar ? 'فوموديل' : 'FomoDeal'}</span>
      </Link>
      <div className="wf-header-actions">
        <Link className="wf-header-partner" href="/partner"><QrCode size={17}/><span>{ar ? 'شريك' : 'Partner'}</span></Link>
        <Link className="wf-header-sell" href="/merchants"><Store size={17}/><span>{ar ? 'ابدأ البيع' : 'Start selling'}</span></Link>
        <button type="button" className="wf-language" onClick={toggleLanguage}>{ar ? 'EN' : 'ع'}</button>
        <Link className="wf-profile" href="/profile" aria-label={ar ? 'الملف الشخصي' : 'Profile'}><UserRound size={19}/></Link>
      </div>
    </header>

    <section className="wf-feed-head">
      <div>
        <p className="wf-eyebrow"><span className="wf-live-dot"/>{ar ? 'السوق المباشر' : 'LIVE MARKET'}</p>
        <h1>{ar ? 'تسوّقها على الهواء' : 'Shop it live.'}</h1>
        <p className="wf-feed-subtitle">{ar ? 'اكتشف منتجات مميزة، وتسوّق مع مجتمعك.' : 'Discover good finds and shop with your community.'}</p>
      </div>
      <Link className="wf-search-link" href="/market" aria-label={ar ? 'ابحث في السوق' : 'Search the market'}><Search size={19}/></Link>
    </section>

    <nav className="wf-categories" aria-label={ar ? 'فئات السوق' : 'Market categories'}>
      {filterOptions.map(option => <button key={option.id} type="button" className={category === option.id ? 'is-active' : ''} aria-pressed={category === option.id} onClick={() => setCategory(option.id)}>{ar ? option.ar : option.en}</button>)}
    </nav>

    <section className="wf-listings" aria-label={ar ? 'منتجات السوق' : 'Marketplace listings'}>
      <div className="wf-listings-heading"><div><h2>{category === 'live' ? (ar ? 'مباشر الآن' : 'Live now') : (ar ? 'اختيارات لك' : 'Picked for you')}</h2><span>{feedProducts.every(product => product.demo !== false) ? (ar ? 'بيانات توضيحية' : 'Demo listings') : (ar ? 'من البائعين' : 'From sellers')}</span></div><Link href="/market">{ar ? 'عرض الكل' : 'See all'} <span aria-hidden="true">›</span></Link></div>
      <div className="wf-product-grid">
        {visibleProducts.map(product => {
          const isLiked = liked.includes(product.id);
          return <article className="wf-product-card" key={product.id}>
            <div className="wf-product-art" style={{ background: product.background }}>
              {product.imageUrl ? <Image className="wf-product-photo" src={product.imageUrl} alt={ar ? product.titleAr : product.titleEn} fill unoptimized sizes="(max-width: 760px) 50vw, 480px" /> : <span className="wf-art-emoji" aria-hidden="true">{product.emoji}</span>}
              {product.demo !== false && <span className="wf-demo-tag">{ar ? 'عينة' : 'Sample'}</span>}
              <div className="wf-stream-top">
                <span className={product.live ? 'wf-status-live' : 'wf-status-tag'}>{product.live && <i/>}{ar ? product.tagAr : product.tagEn}</span>
                {product.live && <span className="wf-viewers"><i aria-hidden="true">▮</i>{product.viewers}</span>}
              </div>
              <div className="wf-seller-chip"><span>{product.sellerMark}</span><strong>{ar ? product.sellerAr : product.sellerEn}</strong>{product.verified !== false && <BadgeCheck size={15} aria-label={ar ? 'متجر موثق' : 'Verified seller'}/>}</div>
              <button type="button" className={`wf-like ${isLiked ? 'is-liked' : ''}`} aria-label={isLiked ? (ar ? 'إزالة من المفضلة' : 'Remove from saved') : (ar ? 'حفظ المنتج' : 'Save listing')} aria-pressed={isLiked} onClick={() => setLiked(current => isLiked ? current.filter(id => id !== product.id) : [...current, product.id])}><Heart size={17} fill={isLiked ? 'currentColor' : 'none'}/></button>
              {product.live && <span className="wf-chat-pill"><MessageCircle size={14}/>{ar ? 'انضم للمحادثة' : 'Join chat'}</span>}
            </div>
            <div className="wf-product-info">
              <h3 dir="auto">{ar ? product.titleAr : product.titleEn}</h3>
              <p>{product.verified !== false && <span className="wf-verified-mark"><BadgeCheck size={13}/>{ar ? 'بائع موثق' : 'Verified seller'}</span>}<span>·</span>{product.viewers} {ar ? 'يتابعون' : 'watching'}</p>
              <div className="wf-price-row"><strong>{money(product)}</strong><Link href={`/checkout?item=${encodeURIComponent(product.id)}`}>{product.live ? (ar ? 'شارك' : 'Shop') : (ar ? 'اشترِ' : 'Buy')} <span aria-hidden="true">››</span></Link></div>
            </div>
          </article>;
        })}
      </div>
      {visibleProducts.length === 0 && <p className="wf-no-results">{ar ? 'لا توجد منتجات في هذه الفئة حالياً.' : 'No listings in this category yet.'}</p>}
    </section>

    <button className="wf-mosta-button" type="button" onClick={() => { setAssistantNotice(''); setAssistantOpen(true); }} aria-label={ar ? 'افتح مساعد موستا' : 'Open Mosta assistant'}>
      <Image src="/brand/mosta-mascot.png" alt="" width={54} height={54} unoptimized />
      <span>{ar ? 'موستا' : 'Mosta'}</span>
    </button>

    <nav className="wf-bottom-nav" aria-label={ar ? 'التنقل الرئيسي' : 'Main navigation'}>
      <Link href="/" aria-current={pathname === '/' ? 'page' : undefined}><HomeIcon size={20}/><span>{ar ? 'الرئيسية' : 'Home'}</span></Link>
      <Link href="/market" aria-current={pathname === '/market' ? 'page' : undefined}><Search size={20}/><span>{ar ? 'تصفّح' : 'Browse'}</span></Link>
      <Link href="/merchants" aria-current={pathname === '/merchants' ? 'page' : undefined}><Store size={20}/><span>{ar ? 'بيع' : 'Sell'}</span></Link>
      <Link href="/profile" aria-current={pathname === '/profile' ? 'page' : undefined}><UserRound size={20}/><span>{ar ? 'حسابي' : 'Account'}</span></Link>
    </nav>

    {assistantOpen && <div className="wf-drawer-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setAssistantOpen(false); }}>
      <section className="wf-assistant-drawer" role="dialog" aria-modal="true" aria-labelledby="wf-assistant-title" dir={ar ? 'rtl' : 'ltr'}>
        <header><div><span className="wf-drawer-mascot"><Image src="/brand/mosta-mascot.png" alt="" width={36} height={36} unoptimized /></span><div><h2 id="wf-assistant-title">{ar ? 'اسأل موستا' : 'Ask Mosta'}</h2><p>{ar ? 'ابحث عن منتج وقارن العروض' : 'Find a product and compare offers'}</p></div></div><button ref={closeButton} type="button" onClick={() => setAssistantOpen(false)} aria-label={ar ? 'إغلاق' : 'Close'}><X size={20}/></button></header>
        {assistantNotice && <p className="wf-assistant-notice" role="status">{assistantNotice}</p>}
        <MuseCommerceThread key={language} mode="offers" onCreateRequest={createBuyerRequest}/>
      </section>
    </div>}

    <style jsx global>{`
      body:has(.wf-home){background:#09090a;color:#f6f6f4}
      .shell:has(.wf-home){width:100%;max-width:none;min-height:100dvh;margin:0;padding:0 0 calc(96px + env(safe-area-inset-bottom,0px));background:#09090a;color:#f6f6f4}
      .shell:has(.wf-home)>.header,.shell:has(.wf-home)>.home-category-links,.shell:has(.wf-home)>.smart-install-banner,.shell:has(.wf-home)>.app-tab-bar,body:has(.wf-home) .bell-entry-splash{display:none!important}
      .wf-home{width:min(980px,100%);min-height:100vh;margin:0 auto;padding:calc(10px + env(safe-area-inset-top,0px)) clamp(14px,3vw,28px) 32px;color:#f6f6f4;font-family:inherit}
      .wf-header{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px}
      .wf-brand,.wf-header-actions,.wf-header-partner,.wf-header-sell{display:flex;align-items:center}
      .wf-brand{gap:9px;color:#f7f7f5;text-decoration:none;font-size:19px;font-weight:950;white-space:nowrap}.wf-brand img{border-radius:13px}
      .wf-header-actions{gap:8px}.wf-header-partner,.wf-header-sell{min-height:38px;justify-content:center;gap:6px;padding:0 11px;border:1px solid #ffffff1c;border-radius:999px;color:#e7e7e8;text-decoration:none;font-size:12px;font-weight:800;white-space:nowrap;background:#ffffff08}
      .wf-header-sell{border-color:#f8e342;background:#f8e342;color:#171611}.wf-language,.wf-profile{display:grid;place-items:center;flex:none;width:38px;height:38px;border:1px solid #ffffff1f;border-radius:50%;background:#141416;color:#fff;font:inherit;font-size:12px;font-weight:900;text-decoration:none}
      .wf-feed-head{display:flex;align-items:end;justify-content:space-between;gap:16px;margin:34px 0 18px}.wf-feed-head>div{min-width:0}.wf-eyebrow{display:flex;align-items:center;gap:7px;margin:0 0 8px;color:#b8b8bd;font-size:11px;font-weight:900;letter-spacing:.11em}.wf-live-dot,.wf-status-live i{width:8px;height:8px;border-radius:50%;background:#f24451;box-shadow:0 0 0 4px #f2445122}.wf-feed-head h1{margin:0;color:#fff;font-size:clamp(27px,6vw,40px);line-height:1.08;font-weight:950;letter-spacing:-.035em}.wf-feed-subtitle{margin:8px 0 0;color:#aaaab0;font-size:14px;line-height:1.5}.wf-search-link{display:grid;place-items:center;flex:none;width:43px;height:43px;border:1px solid #ffffff20;border-radius:50%;color:#fff;background:#171719}
      .wf-categories{display:flex;gap:8px;overflow:auto;margin:0 -2px 24px;padding:3px 2px 8px;scrollbar-width:none}.wf-categories::-webkit-scrollbar{display:none}.wf-categories button{min-height:37px;flex:none;padding:0 15px;border:1px solid #ffffff20;border-radius:999px;background:#151518;color:#d4d4d7;font:inherit;font-size:12px;font-weight:800}.wf-categories button.is-active{border-color:#f8e342;background:#f8e342;color:#171611}
      .wf-listings-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:13px}.wf-listings-heading>div{display:flex;align-items:center;gap:9px}.wf-listings-heading h2{margin:0;font-size:18px;font-weight:900}.wf-listings-heading>div>span{padding:4px 7px;border:1px solid #ffffff17;border-radius:999px;color:#9c9ca3;font-size:9px;font-weight:750}.wf-listings-heading>a{color:#f8e342;text-decoration:none;font-size:12px;font-weight:850;white-space:nowrap}.wf-product-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}
      .wf-product-photo{object-fit:cover}
      .wf-product-card{min-width:0;overflow:hidden;border:1px solid #ffffff13;border-radius:19px;background:#111113;box-shadow:0 12px 30px #0003}.wf-product-art{position:relative;display:flex;align-items:center;justify-content:center;aspect-ratio:.92;overflow:hidden;isolation:isolate}.wf-product-art:after{position:absolute;z-index:-1;inset:35% -30% -45%;content:'';background:radial-gradient(ellipse,#fff5,transparent 68%);filter:blur(14px)}.wf-art-emoji{font-size:clamp(75px,20vw,150px);line-height:1;filter:drop-shadow(0 20px 20px #0004);transform:rotate(-7deg)}.wf-demo-tag{position:absolute;top:9px;inset-inline-end:9px;padding:4px 7px;border:1px solid #fff7;border-radius:999px;background:#09090ab3;color:#fff;font-size:9px;font-weight:800;backdrop-filter:blur(10px)}.wf-stream-top{position:absolute;top:9px;inset-inline-start:9px;display:flex;align-items:center;gap:6px;max-width:calc(100% - 54px)}.wf-status-live,.wf-status-tag,.wf-viewers{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:6px 8px;border-radius:999px;background:#09090acc;color:#fff;font-size:9px;font-weight:850;backdrop-filter:blur(10px)}.wf-status-live{background:#e83e4b;color:#fff}.wf-status-live i{width:6px;height:6px;background:#fff;box-shadow:none}.wf-viewers{background:#09090ad9;font-variant-numeric:tabular-nums}.wf-viewers i{color:#f24753;font-size:9px}.wf-seller-chip{position:absolute;inset-inline-start:9px;bottom:10px;display:flex;align-items:center;gap:5px;max-width:calc(100% - 50px);padding:5px 8px 5px 5px;border:1px solid #ffffff33;border-radius:999px;background:#09090abf;color:#fff;backdrop-filter:blur(10px)}.wf-seller-chip>span{display:grid;place-items:center;width:23px;height:23px;flex:none;border-radius:50%;background:#f8e342;color:#171611;font-size:11px;font-weight:950}.wf-seller-chip strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px}.wf-seller-chip>svg{flex:none;color:#f8e342}.wf-like{position:absolute;inset-inline-end:9px;bottom:10px;display:grid;place-items:center;width:32px;height:32px;border:1px solid #ffffff33;border-radius:50%;background:#09090abf;color:#fff}.wf-like.is-liked{color:#ff6b7a}.wf-chat-pill{position:absolute;inset-inline-end:8px;bottom:49px;display:flex;align-items:center;gap:5px;padding:6px 8px;border-radius:999px;background:#09090acc;color:#fff;font-size:9px;font-weight:800;backdrop-filter:blur(10px)}
      .wf-product-info{padding:10px 10px 11px}.wf-product-info h3{overflow:hidden;margin:0 0 6px;color:#fff;font-size:clamp(11px,2.7vw,14px);font-weight:850;line-height:1.4;text-overflow:ellipsis;white-space:nowrap}.wf-product-info>p{display:flex;align-items:center;gap:5px;overflow:hidden;margin:0;color:#96969c;font-size:9px;white-space:nowrap}.wf-verified-mark{display:flex;align-items:center;gap:3px;color:#c9c9ce}.wf-verified-mark svg{color:#f8e342}.wf-price-row{display:flex;align-items:center;justify-content:space-between;gap:7px;margin-top:10px}.wf-price-row>strong{overflow:hidden;color:#fff;font-size:clamp(14px,3.7vw,18px);font-weight:950;text-overflow:ellipsis;white-space:nowrap}.wf-price-row>a{display:flex;align-items:center;justify-content:center;gap:5px;min-height:32px;flex:none;padding:0 9px;border-radius:999px;background:#f8e342;color:#171611;text-decoration:none;font-size:10px;font-weight:950}.wf-no-results{padding:30px 16px;border:1px dashed #ffffff2a;border-radius:16px;color:#aaa;text-align:center}
      .wf-mosta-button{position:fixed;z-index:80;inset-inline-start:max(14px,calc((100vw - 980px)/2 + 20px));bottom:calc(88px + env(safe-area-inset-bottom,0px));display:grid;place-items:center;gap:0;width:57px;height:57px;padding:0;border:1px solid #f8e3429c;border-radius:19px;background:#f8e342;box-shadow:0 8px 24px #0007;color:#161512}.wf-mosta-button img{width:46px;height:46px;object-fit:contain}.wf-mosta-button>span{position:absolute;top:-8px;inset-inline-end:-9px;padding:3px 6px;border:1px solid #27251a;border-radius:999px;background:#131314;color:#f8e342;font-size:9px;font-weight:900}
      .wf-bottom-nav{position:fixed;z-index:70;inset-inline:0;bottom:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));width:min(700px,calc(100% - 20px));margin:0 auto calc(8px + env(safe-area-inset-bottom,0px));padding:6px;border:1px solid #ffffff1e;border-radius:22px;background:#1b1b1deF;box-shadow:0 12px 36px #0008;backdrop-filter:blur(18px)}.wf-bottom-nav>a{display:grid;justify-items:center;align-content:center;gap:4px;min-height:53px;border-radius:17px;color:#c9c9ce;text-decoration:none}.wf-bottom-nav>a span{font-size:10px;font-weight:800}.wf-bottom-nav>a[aria-current=page]{background:#2a2a2c;color:#f8e342}
      .wf-drawer-backdrop{position:fixed;z-index:200;inset:0;display:flex;align-items:flex-end;justify-content:center;padding:12px;background:#0009;backdrop-filter:blur(5px)}.wf-assistant-drawer{display:flex;flex-direction:column;width:min(620px,100%);max-height:min(86dvh,860px);overflow:hidden;border:1px solid #ffffff20;border-radius:25px 25px 18px 18px;background:#111113;color:#f5f5f5;box-shadow:0 20px 80px #0009}.wf-assistant-drawer>header{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 15px;border-bottom:1px solid #ffffff13;background:#151517}.wf-assistant-drawer>header>div{display:flex;align-items:center;gap:9px}.wf-drawer-mascot{display:grid;place-items:center;width:39px;height:39px;border-radius:13px;background:#f8e342}.wf-drawer-mascot img{width:34px;height:34px;object-fit:contain}.wf-assistant-drawer h2{margin:0;font-size:16px;font-weight:900}.wf-assistant-drawer>header p{margin:2px 0 0;color:#a9a9ae;font-size:11px}.wf-assistant-drawer>header>button{display:grid;place-items:center;width:37px;height:37px;border:1px solid #ffffff20;border-radius:50%;background:#202023;color:#fff}.wf-assistant-notice{margin:10px 14px 0;padding:9px 11px;border-radius:12px;background:#3b2d10;color:#ffe37a;font-size:12px}.wf-assistant-drawer>.muse-thread-offers{width:100%;min-height:0;max-height:calc(86dvh - 72px);overflow:auto;padding:12px;border:0;border-radius:0;background:#111113;box-shadow:none}.wf-assistant-drawer .muse-thread-heading{margin-bottom:9px}.wf-assistant-drawer .muse-messages{max-height:25dvh;overflow:auto}.wf-assistant-drawer .muse-composer{position:sticky;bottom:0;background:#161619}
      @media(min-width:760px){.wf-home{padding-top:20px}.wf-product-grid{gap:17px}.wf-product-art{aspect-ratio:1.04}.wf-product-info{padding:13px}.wf-product-info h3{font-size:14px}.wf-price-row>a{min-height:36px;padding-inline:13px;font-size:11px}.wf-drawer-backdrop{align-items:center}.wf-assistant-drawer{max-height:82dvh;border-radius:25px}.wf-assistant-drawer>.muse-thread-offers{max-height:calc(82dvh - 72px)}}
      @media(max-width:420px){.wf-header-partner span{display:none}.wf-header-partner{width:38px;padding:0}.wf-header-actions{gap:6px}.wf-brand{font-size:17px}.wf-product-grid{gap:9px}.wf-product-card{border-radius:15px}.wf-product-info{padding:9px 8px}.wf-product-info h3{font-size:11px}.wf-product-info>p{font-size:8px}.wf-price-row>a{padding-inline:7px;font-size:9px}}
      @media(prefers-reduced-motion:reduce){.wf-home *{scroll-behavior:auto!important}}
    `}</style>
  </main>;
}
