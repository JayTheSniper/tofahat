'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowUpLeft, BadgeCheck, Clock3, Heart, MessageCircle, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { useLocale } from '@/components/site';
import { useRegion } from '@/components/regional-settings';
import { regions } from '@/lib/regions';
import { getSupabase } from '@/lib/supabase';

type Category = 'all' | 'live' | 'phones' | 'watches' | 'perfume' | 'sale';
type Product = {
  id: string;
  titleAr: string;
  titleEn: string;
  brand: string;
  sellerAr: string;
  sellerEn: string;
  price: number;
  currency: 'EGP' | 'SAR' | 'AED' | 'USD';
  category: Exclude<Category, 'all' | 'live'>;
  emoji: string;
  background: string;
  live: boolean;
  viewers: string;
  sellerMark: string;
  tagAr: string;
  tagEn: string;
  imageUrl?: string;
  verified?: boolean;
};

const filterOptions: Array<{ id: Category; ar: string; en: string }> = [
  { id: 'all', ar: 'مفصّل ليك 🔥', en: 'Picked for you 🔥' }, { id: 'live', ar: 'لايف الآن 🔴', en: 'Live now 🔴' },
  { id: 'phones', ar: 'موبايلات', en: 'Phones' }, { id: 'watches', ar: 'ساعات', en: 'Watches' },
  { id: 'perfume', ar: 'عطور', en: 'Perfume' }, { id: 'sale', ar: 'تخفيض SALE', en: 'Sale' },
];

export default function Home() {
  const language = useLocale();
  const regionSelection = useRegion();
  const currency = regions[regionSelection?.region || 'EG'].currency;
  const [category, setCategory] = useState<Category>('all');
  const [feedProducts, setFeedProducts] = useState<Product[]>([]);
  const [liked, setLiked] = useState<string[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const ar = language === 'ar';

  useEffect(() => {
    const update = () => {
      const now = new Date();
      const next = new Date(now);
      next.setHours(21, 0, 0, 0);
      if (next <= now) next.setDate(next.getDate() + 1);
      setSecondsLeft(Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000)));
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const db = getSupabase();
    if (!db) return;
    let active = true;
    async function loadProducts() {
      const columns = 'id,owner_id,title,brand,model,price_piasters,currency,market_category,image_url,image_urls,listing_tier,original_price_piasters,certified_at';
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
        const productCurrency: Product['currency'] = currencyValue === 'SAR' ? 'SAR' : currencyValue === 'AED' ? 'AED' : currencyValue === 'USD' ? 'USD' : 'EGP';
        const emoji = /airpods|headphone|سماعة|سماعات/.test(text) ? '🎧' : /watch|ساعة|ساعات/.test(text) ? '⌚' : /macbook|laptop|حاسب|كمبيوتر/.test(text) ? '💻' : /perfume|fragrance|عطر/.test(text) ? '🧴' : /iphone|phone|samsung|هاتف|آيفون|موبايل/.test(text) ? '📱' : '🛍️';
        const imageUrls = Array.isArray(row.image_urls) ? row.image_urls : [];
        return [{
          id, titleAr: title, titleEn: title, brand: String(row.brand || ''), sellerAr: profile?.name || 'متجر موثق', sellerEn: profile?.name || 'Verified store',
          price: price / 100, currency: productCurrency, category: productCategory, emoji, background: backgrounds[productCategory], live,
          viewers: new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(liveCounts[id] || 0),
          sellerMark: (profile?.name || 'S').slice(0, 1), tagAr: live ? 'مباشر الآن' : hasDiscount ? 'عرض اليوم' : 'وصل حديثاً',
          tagEn: live ? 'Live now' : hasDiscount ? 'Today’s deal' : 'Just arrived',
          imageUrl: String(row.image_url || imageUrls[0] || ''), verified: Boolean(row.certified_at || profile?.community_verified),
        } satisfies Product];
      });
      if (active) setFeedProducts(mapped);
    }
    void loadProducts().catch(() => { if (active) setFeedProducts([]); });
    return () => { active = false; };
  }, []);

  const regionProducts = feedProducts.filter(product => product.currency === currency);
  const visibleProducts = regionProducts.filter(product => {
    if (category === 'all') return true;
    if (category === 'live') return product.live;
    return product.category === category;
  });
  const money = (product: Product) => new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US', { style: 'currency', currency: product.currency, maximumFractionDigits: 0 }).format(product.price);
  const clock = [Math.floor(secondsLeft / 3600), Math.floor((secondsLeft % 3600) / 60), secondsLeft % 60]
    .map(value => new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US', { minimumIntegerDigits: 2, useGrouping: false }).format(value)).join(':');
  const categoryTiles: Array<{ id: Category; label: string; en: string; icon: string; category: Product['category'] }> = [
    { id: 'phones', label: 'موبايلات', en: 'Phones', icon: '📱', category: 'phones' },
    { id: 'watches', label: 'ساعات', en: 'Watches', icon: '⌚', category: 'watches' },
    { id: 'perfume', label: 'عطور', en: 'Fragrance', icon: '🧴', category: 'perfume' },
    { id: 'sale', label: 'عروض اليوم', en: 'Today’s deals', icon: '⚡', category: 'sale' },
  ];
  const availableBrands = [...new Set(regionProducts.map(product => product.brand.trim()).filter(Boolean))].slice(0, 5);
  const renderProduct = (product: Product) => {
    const isLiked = liked.includes(product.id);
    return <article className="wf-product-card" key={product.id}>
      <Link className="wf-product-art" href={`/item/${encodeURIComponent(product.id)}`} style={{ background: product.background }} aria-label={`${ar ? 'عرض' : 'View'} ${ar ? product.titleAr : product.titleEn}`}>
        {product.imageUrl ? <Image className="wf-product-photo" src={product.imageUrl} alt="" fill unoptimized sizes="(max-width: 760px) 50vw, (max-width: 1200px) 25vw, 20vw" /> : <span className="wf-art-emoji" aria-hidden="true">{product.emoji}</span>}
        <span className={product.live ? 'wf-status-live' : 'wf-status-tag'}>{product.live && <i/>}{product.live ? (ar ? 'مباشر الآن' : 'Live now') : (ar ? 'متاح الآن' : 'Available')}</span>
        {product.live && <span className="wf-viewers"><i aria-hidden="true">▮</i>{product.viewers}</span>}
        <span className="wf-seller-chip"><span>{product.sellerMark}</span><strong>{ar ? product.sellerAr : product.sellerEn}</strong>{product.verified && <BadgeCheck size={14}/>}</span>
      </Link>
      <button type="button" className={`wf-like ${isLiked ? 'is-liked' : ''}`} aria-label={isLiked ? (ar ? 'إزالة من المفضلة' : 'Remove from saved') : (ar ? 'حفظ المنتج' : 'Save listing')} aria-pressed={isLiked} onClick={() => setLiked(current => isLiked ? current.filter(id => id !== product.id) : [...current, product.id])}><Heart size={17} fill={isLiked ? 'currentColor' : 'none'}/></button>
      <div className="wf-product-info">
        <h3 dir="auto"><Link href={`/item/${encodeURIComponent(product.id)}`}>{ar ? product.titleAr : product.titleEn}</Link></h3>
        <p>{product.verified && <span className="wf-verified-mark"><BadgeCheck size={13}/>{ar ? 'بائع موثق' : 'Verified seller'}</span>}{product.live && <span><MessageCircle size={12}/>{ar ? 'مباشر' : 'Live'}</span>}</p>
        <div className="wf-price-row"><strong>{money(product)}</strong><Link href={`/checkout?item=${encodeURIComponent(product.id)}`}>{ar ? 'اشترِ' : 'Buy'} <ArrowUpLeft size={14}/></Link></div>
      </div>
    </article>;
  };

  return <main className="wf-home" dir={ar ? 'rtl' : 'ltr'}>
    <section className="wf-hero" aria-labelledby="wf-home-title">
      <header className="wf-landing-nav">
        <Link className="wf-landing-brand" href="/" aria-label={ar ? 'سبوبة، الرئيسية' : 'SBOBA home'}><Image src="/brand/sboba-bell.png" alt="" width={42} height={42}/><span>سبوبة</span></Link>
        <nav aria-label={ar ? 'التصفح' : 'Navigation'}>
          <Link href="/merchants">{ar ? 'ابدأ البيع' : 'Become a seller'}</Link>
          <Link className="wf-landing-login" href="/account">{ar ? 'تسجيل الدخول' : 'Log in'}</Link>
          <Link className="wf-landing-signup" href="/account">{ar ? 'إنشاء حساب' : 'Sign up'}</Link>
        </nav>
      </header>
      <div className="wf-hero-copy">
        <span className="wf-eyebrow"><Sparkles size={15}/>{ar ? 'منصّة التسوق اللايف' : 'LIVE SHOPPING MARKETPLACE'}</span>
        <h1 id="wf-home-title">{ar ? <>تسوّق لايف.<br/>اكتشف صفقاتك.</> : <>Shop live.<br/>Find your next deal.</>}</h1>
        <p>{ar ? 'ادخل مجتمعات تحبها، قارن الأسعار، وشارك البائعين لحظة بلحظة.' : 'Find your people, compare prices, and shop alongside sellers in real time.'}</p>
        <div className="wf-hero-actions"><Link href="/market" className="wf-hero-primary">{ar ? 'اكتشف السوق' : 'Explore the market'} <ArrowUpLeft size={17}/></Link><Link href="/drops" className="wf-hero-secondary">{ar ? 'شاهد اللايف' : 'Watch live'}</Link></div>
        <div className="wf-hero-proof"><span><ShieldCheck size={16}/>{ar ? 'حماية المشتري' : 'Buyer protection'}</span><span><BadgeCheck size={16}/>{ar ? 'بائعون موثقون' : 'Verified sellers'}</span></div>
      </div>
      <div className="wf-hero-art" aria-label={ar ? 'اكتشف المنتجات والبائعين' : 'Discover products and sellers'}>
        <div className="wf-hero-orbit wf-hero-orbit-one"/><div className="wf-hero-orbit wf-hero-orbit-two"/>
        <div className="wf-hero-float wf-hero-float-top"><span>⚡</span><div><b>{ar ? 'عروض مباشرة' : 'Live deals'}</b><small>{ar ? 'كل يوم' : 'Every day'}</small></div></div>
        <div className="wf-hero-feature">
          <div className="wf-hero-feature-top"><span className="wf-hero-live"><i/>{regionProducts[0]?.live ? (ar ? 'مباشر الآن' : 'LIVE NOW') : (ar ? 'اكتشف السوق' : 'EXPLORE')}</span><span>{ar ? 'سبوبة' : 'SBOBA'}</span></div>
          <div className="wf-hero-feature-image" style={{ background: regionProducts[0]?.background || 'linear-gradient(145deg,#26262a,#5e5e63)' }}>
            {regionProducts[0]?.imageUrl ? <Image src={regionProducts[0].imageUrl} alt="" fill unoptimized sizes="(max-width: 760px) 64vw, 360px"/> : <span aria-hidden="true">{regionProducts[0]?.emoji || '🛍️'}</span>}
          </div>
          <div className="wf-hero-feature-copy"><small>{regionProducts[0] ? (ar ? regionProducts[0].sellerAr : regionProducts[0].sellerEn) : (ar ? 'اكتشف بائعين من مجتمعك' : 'Find sellers in your community')}</small><strong dir="auto">{regionProducts[0] ? (ar ? regionProducts[0].titleAr : regionProducts[0].titleEn) : (ar ? 'منتجات تحبها، وتجربة أقرب لك' : 'Products you love, closer to you')}</strong><b>{regionProducts[0] ? money(regionProducts[0]) : (ar ? 'تصفح حسب الفئة' : 'Browse by category')}</b></div>
        </div>
        <div className="wf-hero-float wf-hero-float-bottom"><span>💬</span><div><b>{ar ? 'تسوّق مع المجتمع' : 'Shop together'}</b><small>{ar ? 'اسأل وشارك' : 'Ask and share'}</small></div></div>
      </div>
    </section>

    <section className="wf-home-live" aria-labelledby="wf-live-title">
      <div className="wf-section-head wf-live-head"><div><span className="wf-eyebrow"><Clock3 size={15}/>{ar ? 'اللقاء اليومي' : 'THE DAILY DROP'}</span><h2 id="wf-live-title">{ar ? 'مزاد ٩:٠٠ مساءً' : 'The 9:00 PM auction'}</h2><p>{ar ? 'موعد يومي لعروض جديدة وبائعين من مجتمعك.' : 'A daily moment for new deals and sellers from your community.'}</p></div><div className="wf-countdown"><small>{ar ? 'يبدأ خلال' : 'STARTS IN'}</small><strong>{clock}</strong><Link href="/drops">{ar ? 'اعرف أكثر' : 'See details'} <ArrowUpLeft size={14}/></Link></div></div>
      <div className="wf-home-listings-head"><h3>{category === 'live' ? (ar ? 'مباشر الآن' : 'Live now') : category === 'all' ? (ar ? 'وصل حديثاً إلى السوق' : 'Recently added') : (filterOptions.find(option => option.id === category)?.[ar ? 'ar' : 'en'] || '')}</h3><Link href="/market">{ar ? 'كل المنتجات' : 'All products'} <ArrowUpLeft size={15}/></Link></div>
      {visibleProducts.length ? <div className="wf-product-grid">{visibleProducts.slice(0, 4).map(renderProduct)}</div> : <div className="wf-home-empty"><span>🛍️</span><p>{ar ? 'لا توجد عروض بهذه العملة الآن. جرّب منطقة أخرى أو ابدأ البيع.' : 'No listings in this currency yet. Try another region or start selling.'}</p><Link href="/merchants">{ar ? 'أضف أول منتج' : 'List the first product'}</Link></div>}
    </section>

    <section className="wf-home-discover" aria-labelledby="wf-discover-title">
      <div className="wf-section-head"><div><span className="wf-eyebrow"><Search size={15}/>{ar ? 'تصفح على طريقتك' : 'BROWSE YOUR WAY'}</span><h2 id="wf-discover-title">{ar ? 'اكتشف ما تحب' : 'Find what you love'}</h2><p>{ar ? 'ابدأ من فئة قريبة من اهتماماتك، أو اسأل مساعدك.' : 'Pick a category or ask your shopping assistant.'}</p></div><Link className="wf-section-link" href="/market">{ar ? 'كل الفئات' : 'All categories'} <ArrowUpLeft size={15}/></Link></div>
      <div className="wf-category-tiles">{categoryTiles.map(tile => <button key={tile.id} type="button" className={category === tile.id ? 'is-active' : ''} aria-pressed={category === tile.id} onClick={() => { setCategory(tile.id); document.getElementById('wf-live-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}><span className="wf-category-icon" aria-hidden="true">{tile.icon}</span><strong>{ar ? tile.label : tile.en}</strong><small>{regionProducts.filter(product => product.category === tile.category).length} {ar ? 'منتج متاح' : 'available'}</small></button>)}</div>
      <form className="wf-mosta" action="/market"><span className="wf-mosta-avatar"><Image src="/brand/mosta-mascot.png" alt="" width={48} height={48}/></span><div className="wf-mosta-copy"><strong>{ar ? 'مساعدك مصطفى' : 'Meet Mosta'}</strong><span>{ar ? 'قول له إيه اللي بتدور عليه' : 'Tell him what you’re looking for'}</span></div><label><span className="wf-sr-only">{ar ? 'ابحث في السوق' : 'Search the market'}</span><input name="q" placeholder={ar ? 'مثال: ساعة ذكية بسعر مناسب' : 'Try: a smart watch under $100'}/></label><button type="submit" aria-label={ar ? 'ابحث' : 'Search'}><Search size={19}/></button></form>
    </section>

    <section className="wf-trust" aria-labelledby="wf-trust-title"><div className="wf-trust-shield"><ShieldCheck size={42}/></div><div className="wf-trust-copy"><span className="wf-eyebrow">{ar ? 'تسوّق براحة بال' : 'SHOP WITH CONFIDENCE'}</span><h2 id="wf-trust-title">{ar ? 'حمايتك جزء من كل طلب.' : 'Protection comes with every order.'}</h2><p>{ar ? 'تأكد من استلام طلبك عبر رمز OTP، وتواصل مع فريقنا لو احتجت مساعدة.' : 'Confirm delivery with an OTP and reach our team whenever you need help.'}</p><Link href="/market">{ar ? 'تعرّف على السوق' : 'Explore the marketplace'} <ArrowUpLeft size={16}/></Link></div><div className="wf-trust-points"><span><ShieldCheck size={18}/>{ar ? 'تأكيد استلام آمن' : 'Secure delivery confirmation'}</span><span><BadgeCheck size={18}/>{ar ? 'ملفات بائعين واضحة' : 'Clear seller profiles'}</span><span><MessageCircle size={18}/>{ar ? 'تواصل مباشر' : 'Direct communication'}</span></div>{availableBrands.length>0&&<div className="wf-brand-strip"><small>{ar ? 'علامات متاحة الآن' : 'BRANDS AVAILABLE NOW'}</small><div>{availableBrands.map(brand=><Link key={brand} href={`/market?q=${encodeURIComponent(brand)}`}>{brand}</Link>)}</div></div>}</section>
    <footer className="wf-footer"><Link href="/" className="wf-footer-brand"><Image src="/brand/sboba-bell.png" alt="" width={33} height={33}/>{ar ? 'سبوبة' : 'SBOBA'}</Link><p>{ar ? 'تسوّق، بيع، وتواصل مع الناس اللي بتحب نفس الحاجات.' : 'Shop, sell, and connect around what you love.'}</p><nav><Link href="/market">{ar ? 'السوق' : 'Market'}</Link><Link href="/merchants">{ar ? 'ابدأ البيع' : 'Start selling'}</Link><Link href="/partner">{ar ? 'الشراكة' : 'Partners'}</Link><Link href="/wallet">{ar ? 'طلباتي' : 'Orders'}</Link></nav><small>© SBOBA</small></footer>

    <style jsx global>{`
      body:has(.wf-home){background:#080809;color:#f7f7f5}
      .shell:has(.wf-home){width:100%;max-width:none;min-height:100dvh;margin:0;padding:0 0 40px;background:#080809;color:#f7f7f5}
      .shell:has(.wf-home)>.header,.shell:has(.wf-home)>.home-category-links,.shell:has(.wf-home)>.smart-install-banner,.shell:has(.wf-home)>.app-tab-bar,body:has(.wf-home) .bell-entry-splash{display:none!important}
      .wf-home{width:min(1480px,100% - 44px);min-height:100vh;margin:0 auto;padding:24px 0 44px;color:#f7f7f5;font-family:inherit}
      .wf-hero{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(340px,.9fr);align-items:center;gap:clamp(24px,6vw,80px);min-height:510px;overflow:hidden;padding:clamp(30px,6vw,76px);border-radius:32px;background:#ffdf3d;color:#111;isolation:isolate}
      .wf-hero:before{position:absolute;z-index:-1;inset:-25% auto auto -7%;width:52%;aspect-ratio:1;border-radius:50%;background:#f1cb24;content:'';filter:blur(1px)}
      .wf-hero-copy{position:relative;z-index:2;max-width:640px}.wf-eyebrow{display:inline-flex;align-items:center;gap:7px;color:currentColor;font-size:11px;font-weight:950;letter-spacing:.04em}.wf-hero .wf-eyebrow{padding:7px 11px;border:1px solid #1112;border-radius:999px;background:#fff5}.wf-hero h1{margin:18px 0 12px;font-size:clamp(48px,7vw,86px);font-weight:1000;line-height:.98;letter-spacing:-.055em}.wf-hero-copy>p{max-width:540px;margin:0;color:#302a12;font-size:clamp(16px,2vw,20px);font-weight:650;line-height:1.65}
      .wf-hero-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:25px}.wf-hero-actions>a{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:48px;padding:0 18px;border:1px solid #111;border-radius:999px;color:#111;text-decoration:none;font-size:13px;font-weight:950}.wf-hero-actions>.wf-hero-primary{background:#111;color:#ffe342}.wf-hero-actions>.wf-hero-secondary{background:#fff4}.wf-hero-proof{display:flex;flex-wrap:wrap;gap:18px;margin-top:25px;color:#28230e}.wf-hero-proof>span{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:850}.wf-hero-proof svg{color:#087d48}
      .wf-hero-art{position:relative;display:grid;place-items:center;min-height:390px}.wf-hero-orbit{position:absolute;aspect-ratio:1;border:1px solid #1112;border-radius:50%;transform:rotate(-22deg)}.wf-hero-orbit-one{width:min(94%,440px);border-width:1px}.wf-hero-orbit-two{width:min(74%,350px);border-style:dashed}.wf-hero-feature{position:relative;z-index:1;width:min(74%,330px);overflow:hidden;padding:10px;border:1px solid #ffffff40;border-radius:27px;background:#151518;color:#fff;box-shadow:0 35px 75px #3f350d55;transform:rotate(-5deg)}.wf-hero-feature-top{display:flex;align-items:center;justify-content:space-between;padding:6px 5px 10px;color:#bdbdc0;font-size:9px;font-weight:900;letter-spacing:.08em}.wf-hero-live{display:flex;align-items:center;gap:6px;color:#fff}.wf-hero-live i,.wf-status-live i{width:7px;height:7px;border-radius:50%;background:#ff455b;box-shadow:0 0 0 4px #ff455b24}.wf-hero-feature-image{position:relative;display:grid;place-items:center;aspect-ratio:1/1.05;overflow:hidden;border-radius:18px;background:linear-gradient(145deg,#35353b,#7b7b7e)}.wf-hero-feature-image img{object-fit:cover}.wf-hero-feature-image>span{font-size:clamp(82px,13vw,150px);filter:drop-shadow(0 15px 15px #0005)}.wf-hero-feature-copy{display:grid;gap:5px;padding:11px 5px 7px}.wf-hero-feature-copy small{color:#aaa;font-size:10px}.wf-hero-feature-copy strong{overflow:hidden;font-size:14px;text-overflow:ellipsis;white-space:nowrap}.wf-hero-feature-copy b{color:#ffe342;font-size:17px}.wf-hero-float{position:absolute;z-index:2;display:flex;align-items:center;gap:9px;padding:10px 13px;border:1px solid #17171712;border-radius:16px;background:#fff;color:#171717;box-shadow:0 14px 30px #0002}.wf-hero-float>span{display:grid;place-items:center;width:35px;height:35px;border-radius:12px;background:#ffdf3d;font-size:17px}.wf-hero-float>div{display:grid;gap:2px}.wf-hero-float b{font-size:10px}.wf-hero-float small{color:#757575;font-size:9px}.wf-hero-float-top{top:14%;inset-inline-start:0}.wf-hero-float-bottom{bottom:13%;inset-inline-end:-2%}
      .wf-home-live,.wf-home-discover{margin-top:72px}.wf-section-head{display:flex;align-items:end;justify-content:space-between;gap:20px;margin-bottom:25px}.wf-section-head>div{min-width:0}.wf-section-head .wf-eyebrow{color:#ffe34a}.wf-section-head h2{margin:8px 0 4px;font-size:clamp(27px,4vw,42px);font-weight:950;letter-spacing:-.035em}.wf-section-head p{margin:0;color:#a8a8ad;font-size:14px;line-height:1.6}.wf-live-head{align-items:center}.wf-countdown{display:grid;justify-items:center;gap:4px;min-width:170px;padding:11px 15px;border:1px solid #ffdf3d4d;border-radius:18px;background:#141416}.wf-countdown small{color:#b8b8bd;font-size:9px;font-weight:850;letter-spacing:.08em}.wf-countdown strong{color:#ffe342;font-size:25px;font-variant-numeric:tabular-nums;letter-spacing:.06em}.wf-countdown>a{display:flex;align-items:center;gap:4px;color:#fff;text-decoration:none;font-size:10px;font-weight:800}.wf-home-listings-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 14px}.wf-home-listings-head h3{margin:0;font-size:17px;font-weight:900}.wf-home-listings-head>a,.wf-section-link{display:inline-flex;align-items:center;gap:4px;color:#ffe342;text-decoration:none;font-size:12px;font-weight:850;white-space:nowrap}
      .wf-product-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}.wf-product-card{position:relative;min-width:0;overflow:hidden;border:1px solid #ffffff17;border-radius:20px;background:#121214;box-shadow:0 12px 30px #0003}.wf-product-art{position:relative;display:flex;align-items:center;justify-content:center;aspect-ratio:4/4.7;overflow:hidden;isolation:isolate;text-decoration:none}.wf-product-photo{object-fit:cover}.wf-art-emoji{font-size:clamp(75px,11vw,135px);line-height:1;filter:drop-shadow(0 20px 20px #0004);transform:rotate(-7deg)}.wf-status-live,.wf-status-tag,.wf-viewers{position:absolute;top:10px;inset-inline-start:10px;display:inline-flex;align-items:center;gap:6px;max-width:calc(100% - 56px);padding:7px 9px;border-radius:999px;background:#09090ad9;color:#fff;font-size:9px;font-weight:900;backdrop-filter:blur(12px)}.wf-status-live{background:#de3246}.wf-status-live i{width:6px;height:6px}.wf-viewers{inset-inline-start:auto;inset-inline-end:10px;background:#09090ad9;font-variant-numeric:tabular-nums}.wf-seller-chip{position:absolute;inset-inline-start:10px;bottom:10px;display:flex;align-items:center;gap:5px;max-width:calc(100% - 56px);padding:5px 8px 5px 5px;border:1px solid #ffffff33;border-radius:999px;background:#09090abf;color:#fff;backdrop-filter:blur(10px)}.wf-seller-chip>span{display:grid;place-items:center;width:24px;height:24px;flex:none;border-radius:50%;background:#ffe342;color:#171611;font-size:11px;font-weight:950}.wf-seller-chip strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px}.wf-seller-chip>svg{flex:none;color:#ffe342}.wf-like{position:absolute;z-index:2;inset-inline-end:10px;bottom:10px;display:grid;place-items:center;width:34px;height:34px;border:1px solid #ffffff40;border-radius:50%;background:#09090abd;color:#fff}.wf-like.is-liked{color:#ff7182}.wf-product-info{padding:12px}.wf-product-info h3{overflow:hidden;margin:0 0 8px;color:#fff;font-size:13px;font-weight:850;line-height:1.4;text-overflow:ellipsis;white-space:nowrap}.wf-product-info h3 a{color:inherit;text-decoration:none}.wf-product-info>p{display:flex;align-items:center;gap:8px;min-height:16px;overflow:hidden;margin:0;color:#99999f;font-size:9px;white-space:nowrap}.wf-product-info>p>span{display:inline-flex;align-items:center;gap:3px}.wf-verified-mark{color:#ccc}.wf-verified-mark svg{color:#ffe342}.wf-price-row{display:flex;align-items:center;justify-content:space-between;gap:7px;margin-top:11px}.wf-price-row>strong{overflow:hidden;color:#fff;font-size:17px;font-weight:950;text-overflow:ellipsis;white-space:nowrap}.wf-price-row>a{display:flex;align-items:center;justify-content:center;gap:4px;min-height:34px;flex:none;padding:0 10px;border-radius:999px;background:#ffe342;color:#171611;text-decoration:none;font-size:10px;font-weight:950}.wf-home-empty{display:grid;justify-items:center;gap:10px;padding:30px;border:1px dashed #ffffff25;border-radius:22px;text-align:center}.wf-home-empty>span{font-size:34px}.wf-home-empty p{margin:0;color:#b3b3b8}.wf-home-empty>a{color:#ffe342;font-size:12px;font-weight:850;text-decoration:none}
      .wf-home-discover{padding:36px;border:1px solid #ffffff18;border-radius:26px;background:#111113}.wf-home-discover .wf-section-head{margin-bottom:19px}.wf-category-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:11px}.wf-category-tiles>button{display:grid;justify-items:start;gap:7px;min-height:132px;padding:16px;border:1px solid #ffffff16;border-radius:17px;background:#19191b;color:#f7f7f5;text-align:start;font:inherit;transition:background .18s,border-color .18s,transform .18s}.wf-category-tiles>button:hover{transform:translateY(-2px);border-color:#ffe34266}.wf-category-tiles>button.is-active{border-color:#ffe342;background:#2a281b}.wf-category-icon{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;background:#ffe342;color:#161616;font-size:22px}.wf-category-tiles strong{font-size:13px;font-weight:900}.wf-category-tiles small{color:#a6a6ab;font-size:10px}.wf-mosta{display:grid;grid-template-columns:auto minmax(130px,1fr) minmax(160px,1.5fr) auto;align-items:center;gap:12px;margin-top:17px;padding:12px;border:1px solid #ffffff1a;border-radius:19px;background:#19191b}.wf-mosta-avatar{display:grid;place-items:center;width:48px;height:48px;overflow:hidden;border-radius:15px;background:#ffe342}.wf-mosta-avatar img{width:42px;height:42px;object-fit:contain}.wf-mosta-copy{display:grid;gap:4px}.wf-mosta-copy strong{font-size:13px}.wf-mosta-copy span{color:#a7a7ad;font-size:10px}.wf-mosta>label{min-width:0}.wf-mosta input{width:100%;height:42px;padding:0 13px;border:1px solid #ffffff1b;border-radius:12px;background:#111113;color:#fff;font:inherit;font-size:11px}.wf-mosta input::placeholder{color:#87878e}.wf-mosta>button{display:grid;place-items:center;width:42px;height:42px;border:0;border-radius:12px;background:#ffe342;color:#111}
      .wf-trust{display:grid;grid-template-columns:auto minmax(0,1fr) minmax(170px,.55fr) minmax(150px,.5fr);align-items:center;gap:24px;margin-top:72px;padding:clamp(24px,5vw,50px);border-radius:27px;background:#ffdf3d;color:#121212}.wf-trust-shield{display:grid;place-items:center;width:74px;height:74px;border:2px solid #111;border-radius:22px;background:#fff7}.wf-trust-copy .wf-eyebrow{color:#3d3511}.wf-trust-copy h2{max-width:650px;margin:8px 0;font-size:clamp(25px,4vw,39px);font-weight:950;line-height:1.1;letter-spacing:-.035em}.wf-trust-copy p{max-width:620px;margin:0;color:#39320e;font-size:14px;line-height:1.7}.wf-trust-copy>a{display:inline-flex;align-items:center;gap:5px;margin-top:17px;color:#111;text-decoration:none;font-size:12px;font-weight:950}.wf-trust-points{display:grid;gap:10px;padding-inline-start:20px;border-inline-start:1px solid #1113}.wf-trust-points span{display:flex;align-items:center;gap:8px;font-size:11px;font-weight:850}.wf-trust-points svg{color:#0c7646}.wf-brand-strip{display:grid;gap:9px;padding-inline-start:18px;border-inline-start:1px solid #1113}.wf-brand-strip>small{font-size:9px;font-weight:950;letter-spacing:.07em}.wf-brand-strip>div{display:flex;flex-wrap:wrap;gap:6px}.wf-brand-strip a{display:inline-flex;align-items:center;min-height:29px;padding:0 9px;border:1px solid #1113;border-radius:999px;background:#fff5;color:#171717;text-decoration:none;font-size:10px;font-weight:850}.wf-footer{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:12px 24px;margin-top:56px;padding:25px 0 8px;border-top:1px solid #ffffff1a;color:#aaa}.wf-footer-brand{display:flex;align-items:center;gap:8px;color:#fff;text-decoration:none;font-weight:950}.wf-footer-brand img{border-radius:10px}.wf-footer>p{margin:0;font-size:11px}.wf-footer>nav{display:flex;flex-wrap:wrap;gap:15px}.wf-footer>nav a{color:#d4d4d7;text-decoration:none;font-size:10px;font-weight:750}.wf-footer>small{grid-column:1/-1;color:#777;font-size:9px}
      @media(max-width:1100px){.wf-home{width:min(100% - 34px,1050px)}.wf-hero{grid-template-columns:minmax(0,1fr) minmax(290px,.8fr);min-height:440px;padding:clamp(25px,5vw,48px)}.wf-hero-art{min-height:340px}.wf-product-grid{grid-template-columns:repeat(3,minmax(0,1fr))}.wf-trust{grid-template-columns:auto minmax(0,1fr)}.wf-trust-points,.wf-brand-strip{grid-column:1/-1;grid-template-columns:repeat(3,1fr);padding:16px 0 0;border-inline-start:0;border-top:1px solid #1113}.wf-brand-strip>small{grid-column:1/-1}}
      @media(max-width:760px){.shell:has(.wf-home){padding-bottom:calc(98px + env(safe-area-inset-bottom,0px))}.wf-home{width:calc(100% - 24px);padding:14px 0 28px}.wf-hero{grid-template-columns:1fr;gap:4px;min-height:unset;padding:28px 22px 20px;border-radius:24px}.wf-hero h1{margin-top:14px;font-size:clamp(43px,11vw,63px)}.wf-hero-copy>p{font-size:14px}.wf-hero-actions{gap:8px;margin-top:18px}.wf-hero-actions>a{min-height:42px;padding-inline:13px;font-size:11px}.wf-hero-proof{gap:12px;margin-top:18px}.wf-hero-proof>span{font-size:9px}.wf-hero-art{min-height:305px;margin-top:5px}.wf-hero-feature{width:min(68%,280px);padding:8px;border-radius:23px}.wf-hero-feature-image{border-radius:15px}.wf-hero-feature-copy{padding:9px 4px 5px}.wf-hero-feature-copy strong{font-size:12px}.wf-hero-feature-copy b{font-size:15px}.wf-hero-float{gap:7px;padding:8px 10px;border-radius:14px}.wf-hero-float>span{width:30px;height:30px}.wf-hero-float b{font-size:9px}.wf-hero-float small{font-size:8px}.wf-hero-float-top{top:13%;inset-inline-start:-1%}.wf-hero-float-bottom{bottom:10%;inset-inline-end:-1%}.wf-home-live,.wf-home-discover,.wf-trust{margin-top:48px}.wf-section-head{align-items:flex-start;margin-bottom:17px}.wf-section-head h2{font-size:27px}.wf-section-head p{font-size:11px}.wf-live-head{align-items:center}.wf-countdown{min-width:115px;padding:9px}.wf-countdown strong{font-size:18px}.wf-countdown small{font-size:8px}.wf-countdown>a{font-size:9px}.wf-home-listings-head h3{font-size:14px}.wf-product-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.wf-product-card{border-radius:15px}.wf-product-art{aspect-ratio:1/1.13}.wf-status-live,.wf-status-tag,.wf-viewers{top:7px;inset-inline-start:7px;padding:6px 7px;font-size:8px}.wf-viewers{inset-inline-start:auto;inset-inline-end:7px}.wf-seller-chip{inset-inline-start:7px;bottom:7px;max-width:calc(100% - 44px)}.wf-seller-chip strong{font-size:8px}.wf-seller-chip>span{width:21px;height:21px}.wf-like{inset-inline-end:7px;bottom:7px;width:30px;height:30px}.wf-product-info{padding:9px}.wf-product-info h3{font-size:11px}.wf-product-info>p{font-size:8px}.wf-price-row{margin-top:8px}.wf-price-row>strong{font-size:14px}.wf-price-row>a{min-height:30px;padding-inline:7px;font-size:9px}.wf-home-discover{padding:18px 13px;border-radius:20px}.wf-category-tiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.wf-category-tiles>button{min-height:112px;padding:12px;border-radius:14px}.wf-category-icon{width:36px;height:36px;font-size:19px}.wf-category-tiles strong{font-size:11px}.wf-category-tiles small{font-size:9px}.wf-section-link{font-size:10px}.wf-mosta{grid-template-columns:auto minmax(0,1fr) auto;gap:9px;padding:9px}.wf-mosta-avatar{width:40px;height:40px}.wf-mosta-avatar img{width:36px;height:36px}.wf-mosta-copy strong{font-size:11px}.wf-mosta-copy span{font-size:9px}.wf-mosta>label{grid-column:1/3;grid-row:2}.wf-mosta input{height:38px;font-size:10px}.wf-mosta>button{grid-column:3;grid-row:2;width:38px;height:38px}.wf-trust{grid-template-columns:auto minmax(0,1fr);gap:13px;padding:22px 18px;border-radius:22px}.wf-trust-shield{width:48px;height:48px;border-radius:15px}.wf-trust-shield svg{width:28px}.wf-trust-copy h2{font-size:24px}.wf-trust-copy p{font-size:11px}.wf-trust-points,.wf-brand-strip{grid-template-columns:1fr;gap:8px}.wf-trust-points span{font-size:10px}.wf-brand-strip>div{gap:5px}.wf-footer{grid-template-columns:auto 1fr;gap:10px 12px;margin-top:40px;padding-top:18px}.wf-footer>p{grid-column:1/-1;grid-row:2;line-height:1.6}.wf-footer>nav{grid-column:1/-1;grid-row:3;gap:12px}.wf-footer>small{grid-row:4}}
      @media(max-width:400px){.wf-hero{padding-inline:17px}.wf-hero-proof{gap:8px}.wf-hero-proof>span{font-size:8px}.wf-live-head{gap:8px}.wf-section-head h2{font-size:24px}.wf-countdown{min-width:104px}.wf-countdown strong{font-size:16px}.wf-product-grid{gap:7px}.wf-product-info{padding:8px}.wf-price-row>strong{font-size:13px}.wf-price-row>a{gap:2px;padding-inline:6px;font-size:8px}}
      @media(min-width:901px){.sboba-bottom-nav{display:none!important}.shell:has(.wf-home){padding-bottom:0}}
      .shell:has(.wf-home){padding:0;background:#080809}.wf-home{width:100%;margin:0;padding:0 0 44px}.wf-hero{width:100%;min-height:min(780px,100svh);grid-template-columns:minmax(0,1fr) minmax(360px,.86fr);grid-template-rows:auto 1fr;gap:0 clamp(28px,5vw,84px);padding:18px max(6vw,calc((100vw - 1440px)/2));border-radius:0;background:#ffe500}.wf-hero:before{inset:-40% auto auto 2%;width:60%;background:#f4d900}.wf-landing-nav{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:22px;min-height:62px}.wf-landing-brand{display:inline-flex;align-items:center;gap:9px;color:#111;text-decoration:none;font-size:30px;font-weight:1000;letter-spacing:-.06em}.wf-landing-brand img{width:42px;height:42px;object-fit:contain;border-radius:13px}.wf-landing-nav nav{display:flex;align-items:center;gap:10px}.wf-landing-nav nav>a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border:1px solid transparent;border-radius:999px;color:#111;text-decoration:none;font-size:13px;font-weight:850;white-space:nowrap}.wf-landing-nav nav>.wf-landing-login{background:#171719;color:#fff}.wf-landing-nav nav>.wf-landing-signup{border-color:#222;background:transparent}.wf-hero-copy{align-self:center;padding-block:42px}.wf-hero h1{max-width:700px;font-size:clamp(55px,7.2vw,104px);line-height:.99;letter-spacing:-.065em}.wf-hero-art{align-self:center;min-height:500px}.wf-hero-feature{width:min(69%,350px);transform:rotate(0deg)}.wf-hero-orbit-one{width:min(96%,500px)}.wf-hero-orbit-two{width:min(77%,390px)}.wf-hero-float-top{top:12%;inset-inline-start:-1%}.wf-hero-float-bottom{bottom:11%;inset-inline-end:-1%}.wf-home-live,.wf-home-discover{width:min(1400px,calc(100% - 64px));margin-inline:auto}.wf-home-live{margin-top:92px}.wf-home-discover{margin-top:88px}.wf-trust{width:100%;min-height:370px;margin-top:92px;padding-inline:max(6vw,calc((100vw - 1440px)/2));border-radius:0}.wf-footer{width:min(1400px,calc(100% - 64px));margin-inline:auto;padding-block:35px 15px}.wf-product-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
      @media(max-width:760px){.wf-hero{grid-template-columns:1fr;grid-template-rows:auto auto 1fr;min-height:unset;padding:10px 18px 24px;border-radius:0}.wf-landing-nav{gap:8px;min-height:50px}.wf-landing-brand{gap:5px;font-size:23px}.wf-landing-brand img{width:34px;height:34px}.wf-landing-nav nav{gap:4px}.wf-landing-nav nav>a{min-height:35px;padding-inline:9px;font-size:9px}.wf-hero-copy{padding-block:22px 4px}.wf-hero h1{font-size:clamp(44px,12vw,66px)}.wf-hero-art{min-height:310px}.wf-home-live,.wf-home-discover{width:calc(100% - 26px);margin-top:48px}.wf-trust{width:100%;min-height:unset;margin-top:48px;padding:23px 17px;border-radius:0}.wf-footer{width:calc(100% - 26px);margin-top:38px}.wf-product-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(prefers-reduced-motion:reduce){.wf-home *{scroll-behavior:auto!important;transition:none!important}}
    `}</style>
  </main>;
}
