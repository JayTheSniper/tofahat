'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useLocale } from '@/components/site';
import { useRegion } from '@/components/regional-settings';
import { regions } from '@/lib/regions';
import { getSupabase } from '@/lib/supabase';
import { qrDataUrl } from '@/lib/venue-qr';

type Category = 'all' | 'live' | 'phones' | 'watches' | 'perfume' | 'sale';
type Product = {
  id: string;
  titleAr: string;
  titleEn: string;
  brand: string;
  sellerAr: string;
  sellerEn: string;
  price: number;
  originalPrice?: number;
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

export default function Home() {
  const language = useLocale();
  const regionSelection = useRegion();
  const currency = regions[regionSelection?.region || 'EG'].currency;
  const [feedProducts, setFeedProducts] = useState<Product[]>([]);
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
          price: price / 100, originalPrice: hasDiscount ? originalPrice / 100 : undefined, currency: productCurrency, category: productCategory, emoji, background: backgrounds[productCategory], live,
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
  const money = (product: Product) => new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US', { style: 'currency', currency: product.currency, maximumFractionDigits: 0 }).format(product.price);
  const clock = [Math.floor(secondsLeft / 3600), Math.floor((secondsLeft % 3600) / 60), secondsLeft % 60]
    .map(value => new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US', { minimumIntegerDigits: 2, useGrouping: false }).format(value)).join(':');
  useEffect(() => {
    const nodes = document.querySelectorAll<HTMLElement>('.spatial-reveal');
    if (!('IntersectionObserver' in window)) { nodes.forEach(node => node.classList.add('is-visible')); return; }
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
    }), { threshold: 0.14, rootMargin: '0px 0px -5% 0px' });
    nodes.forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [feedProducts.length]);
  const structuredData = {
    '@context': 'https://schema.org', '@type': 'ItemList', name: ar ? 'منتجات سبوبة' : 'SBOBA products',
    numberOfItems: regionProducts.length,
    itemListElement: regionProducts.slice(0, 24).map((product, index) => ({
      '@type': 'ListItem', position: index + 1,
      item: { '@type': 'Product', name: ar ? product.titleAr : product.titleEn, image: product.imageUrl || undefined,
        brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
        seller: { '@type': 'Organization', name: product.sellerAr, ...(product.verified ? { award: 'Seller verified' } : {}) },
        offers: { '@type': 'AggregateOffer', lowPrice: product.price.toFixed(2), highPrice: (product.originalPrice || product.price).toFixed(2), offerCount: 1,
          priceCurrency: product.currency, availability: 'https://schema.org/InStock', url: `https://sboba.com/item/${encodeURIComponent(product.id)}`,
        } }
    }))
  };
  const featured = regionProducts[0];
  const qr = qrDataUrl('https://sboba.com/drops');
  const categories = [
    { name: 'جوالات', icon: '📱', product: regionProducts.find(item => item.category === 'phones') },
    { name: 'إلكترونيات', icon: '🎧', product: regionProducts.find(item => item.emoji === '🎧') || regionProducts[1] },
    { name: 'ساعات', icon: '⌚', product: regionProducts.find(item => item.category === 'watches') },
    { name: 'عطور', icon: '🧴', product: regionProducts.find(item => item.category === 'perfume') },
  ];
  return <main className="spatial-home" dir={ar ? 'rtl' : 'ltr'}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
    <header className="spatial-nav"><Link className="spatial-brand" href="/" aria-label={ar ? 'سبوبة، الرئيسية' : 'SBOBA home'}><Image src="/brand/sboba-bell.png" alt="" width={38} height={38}/><span>سبوبة</span></Link><nav aria-label={ar ? 'التصفح' : 'Navigation'}><Link className="nav-seller" href="/merchants">{ar ? 'ابدأ البيع' : 'Start selling'}</Link><Link className="nav-login" href="/account">{ar ? 'دخول' : 'Log in'}</Link></nav></header>
    <section className="spatial-section spatial-hero" aria-labelledby="spatial-title">
      <div className="spatial-copy spatial-reveal"><span className="spatial-kicker"><i/> {ar ? 'السوق المباشر' : 'LIVE WHOLESALE MARKET'}</span><h1 id="spatial-title"><span>{ar ? 'سوق الجملة المباشر.' : 'Wholesale, live.'}</span><span>{ar ? 'لقطات لايف بأسعار تكسر السوق.' : 'Deals that move fast.'}</span></h1><p>{ar ? 'نربطك مباشرة بالمستورد والتاجر بدون وسطاء — مزادات حية وصفقات خاطفة بأقل سعر في السوق مضمون.' : 'Meet importers and sellers directly, with live auctions and quick-moving deals.'}</p>
        <div className="hero-deal">{featured?.originalPrice ? <><div><small>{ar ? 'سعر السوق' : 'Market price'}</small><del><data value={featured.originalPrice}>{money({ ...featured, price: featured.originalPrice })}</data></del></div><span>←</span><div className="deal-now"><small>{ar ? 'سعرنا المباشر' : 'Live price'}</small><strong><data value={featured.price}>{money(featured)}</data> ⚡</strong></div></> : <div className="deal-now"><small>{ar ? 'سعر مباشر من البائع' : 'Seller’s live price'}</small><strong>{featured ? <data value={featured.price}>{money(featured)}</data> : (ar ? 'شاهد الأسعار في السوق' : 'Explore live prices')} ⚡</strong></div>}</div>
        <Link href="/drops" className="qr-cta"><Image src={qr} alt={ar ? 'رمز QR للدخول إلى البث' : 'QR code to enter the live auction'} width={58} height={58} unoptimized/><span><b>{ar ? 'امسح وادخل البث فوراً' : 'Scan to enter live'}</b><small>{ar ? 'مزادات وصفقات مباشرة' : 'Auctions and live deals'}</small></span>↖</Link>
      </div>
      <div className="phone-stage spatial-reveal" aria-label={ar ? 'واجهة مزاد مباشر' : 'Live auction preview'}><div className="phone-shell"><div className="phone-island"/><div className="phone-screen"><div className="phone-top"><b>سبوبة</b><span>🔴 {ar ? 'مباشر' : 'LIVE'}</span></div><div className="phone-product" style={{background:featured?.background||'linear-gradient(145deg,#121c25,#586f79)'}}>{featured?.imageUrl?<Image src={featured.imageUrl} alt="" fill unoptimized sizes="320px"/>:<span>{featured?.emoji||'📱'}</span>}<b>{featured?money(featured):'⚡'}</b></div><div className="phone-bid"><small>{ar?'المزايدة الحالية':'CURRENT BID'}</small><strong>{featured?money(featured):'—'}</strong><Link href="/drops">{ar?'زايد الآن':'Bid now'} ⚡</Link></div></div></div><div className="float-pill float-reactions">❤️ <b>+٢٤</b> ✨ 🔥</div><div className="float-pill float-price"><i/> {ar?'مزايدة جديدة':'New bid'} <b>{featured?money(featured):'⚡'}</b></div></div>
    </section>
    <section className="spatial-section spatial-auction" aria-labelledby="auction-title"><div className="auction-visual spatial-reveal"><div className="auction-grid"><span className="auction-live">🔴 {ar?'مباشر':'LIVE'}</span><span className="auction-clock">{clock}</span><div className="auction-center"><div className="auction-orbit">⚡</div><h3>{ar?'المزاد شغال':'Auction is live'}</h3><p>{featured?(ar?featured.titleAr:featured.titleEn):(ar?'صفقات جديدة كل يوم':'New deals every day')}</p><strong>{featured?money(featured):'—'}</strong><Link href="/drops">{ar?'انضم للبث الآن':'Join live now'} ↖</Link></div>{regionProducts.slice(0,3).map(product=><div className="auction-float" key={product.id}>{product.imageUrl?<Image src={product.imageUrl} alt="" width={48} height={48} unoptimized/>:<span>{product.emoji}</span>}<b>{money(product)}</b></div>)}</div></div><div className="spatial-copy spatial-reveal"><span className="spatial-kicker">🔴 {ar?'كل ثانية تفرق':'EVERY SECOND COUNTS'}</span><h2 id="auction-title">{ar?'زايد في الثانية. واخطف اللقطة.':'Bid in a second. Catch the deal.'}</h2><p>{ar?'ادخل المزاد، تابع السعر لحظة بلحظة، وخليك أول واحد يخطف الصفقة.':'Follow every bid in real time and be first to catch the deal.'}</p><div className="auction-facts"><span>⚡ {ar?'مزايدات فورية':'Instant bids'}</span><span>💬 {ar?'تفاعل مباشر':'Live interaction'}</span><span>🛡️ {ar?'دفع محمي':'Protected checkout'}</span></div><Link href="/drops" className="dark-cta">{ar?'انضم للبث الآن':'Join live now'} ↖</Link></div></section>
    <section className="spatial-section spatial-wholesale" aria-labelledby="wholesale-title"><div className="spatial-copy spatial-reveal"><span className="spatial-kicker">✦ {ar?'طبقة تجميع الجملة':'WHOLESALE AGGREGATION'}</span><h2 id="wholesale-title">{ar?'طبقة الأسعار الأرخص.. فوق كل المتاجر.':'Wholesale prices, across every category.'}</h2><p>{ar?'قارن عروض التجار في مكان واحد. تظهر وفورات السعر عندما يوفّر البائع سعرًا أصليًا للمقارنة.':'Compare seller listings in one place. Savings appear only when a seller provides an original price.'}</p><form action="/market" className="spatial-search"><Search size={19}/><input name="q" placeholder={ar?'ابحث عن جوال، إلكترونيات، ساعات...':'Search phones, electronics, watches...'}/><button aria-label={ar?'بحث':'Search'}>↖</button></form></div><div className="bento-grid spatial-reveal">{categories.map((item,index)=><Link href={item.product?`/item/${encodeURIComponent(item.product.id)}`:`/market?q=${encodeURIComponent(item.name)}`} className={`bento-card bento-${index+1}`} key={item.name} style={item.product?.background?{background:item.product.background}:undefined}>{item.product?.imageUrl&&<Image src={item.product.imageUrl} alt="" fill unoptimized sizes="(max-width: 760px) 45vw, 28vw"/>}<span className="bento-icon">{item.product?.emoji||item.icon}</span><span className="bento-tag">{item.product?.originalPrice?`${Math.round((1-item.product.price/item.product.originalPrice)*100)}% ${ar?'وفر':'OFF'}`:(ar?'عروض مباشرة':'LIVE DEALS')}</span><span className="bento-bottom"><b>{item.name}</b><small>{item.product?<data value={item.product.price}>{money(item.product)}</data>:(ar?'اكتشف العروض':'Explore listings')}</small></span></Link>)}</div></section>
    <section className="spatial-section spatial-trust" aria-labelledby="trust-title"><div className="spatial-copy spatial-reveal"><span className="spatial-kicker">🛡️ {ar?'حماية المشتري':'BUYER PROTECTION'}</span><h2 id="trust-title">{ar?'افحص طلبك قبل ما تدفع.':'Check your order before you pay.'}</h2><p>{ar?'حماية ١٠٠٪ للمشتري عبر كود التحقق عند الاستلام OTP — توصيل سريع في مصر والسعودية.':'Buyer protection with an OTP at delivery, with fast shipping in Egypt and Saudi Arabia.'}</p><div className="trust-steps"><span><b>١</b>{ar?'استلم طلبك':'Receive order'}</span><span><b>٢</b>{ar?'افحص المنتج':'Inspect item'}</span><span><b>٣</b>{ar?'أكد بكود OTP':'Confirm with OTP'}</span></div><Link href="/market" className="trust-qr"><Image src={qr} alt={ar?'رمز QR للسوق':'Marketplace QR code'} width={52} height={52} unoptimized/><b>{ar?'افتح السوق وابدأ التسوق':'Open the market'}</b>↖</Link></div><div className="trust-product spatial-reveal">{featured?.imageUrl?<Image className="trust-product-image" src={featured.imageUrl} alt={ar?featured.titleAr:featured.titleEn} width={560} height={560} unoptimized/>:<div className="trust-product-fallback">{featured?.emoji||'📦'}</div>}<div className="trust-stamp"><svg viewBox="0 0 120 120" aria-hidden="true"><defs><path id="seal-circle" d="M60 60m-43 0a43 43 0 1 1 86 0a43 43 0 1 1-86 0"/></defs><text><textPath href="#seal-circle">حماية المشتري · فحص قبل الدفع · </textPath></text></svg><span>✓</span></div><div className="trust-caption">🛡️ <b>{ar?'حماية المشتري':'Buyer protection'}</b><small>{ar?'فحص قبل الدفع':'Inspect before payment'}</small></div></div><footer className="spatial-footer"><Link href="/" className="spatial-brand"><Image src="/brand/sboba-bell.png" alt="" width={30} height={30}/>سبوبة</Link><nav><Link href="/terms">{ar?'الشروط':'Terms'}</Link><Link href="/privacy">{ar?'الخصوصية':'Privacy'}</Link><Link href="/contact">{ar?'تواصل معنا':'Contact'}</Link></nav><small>© SBOBA</small></footer></section>
    <style jsx global>{`
      @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600;700&display=swap');
      :root{--electric:#FFF200;--obsidian:#0A0A0A;--spring:cubic-bezier(.22,1,.36,1)}body:has(.spatial-home){margin:0;background:var(--obsidian);color:white;font-family:'IBM Plex Sans Arabic',Cairo,Arial,sans-serif}.shell:has(.spatial-home){width:100%;max-width:none;min-height:100vh;margin:0;padding:0;background:var(--obsidian);color:white}.sboba-bottom-nav{display:none!important}.spatial-home{width:100%;overflow:clip;background:var(--obsidian);color:white}.spatial-nav{position:sticky;top:9px;z-index:20;display:flex;align-items:center;justify-content:space-between;width:min(1120px,calc(100% - 32px));height:58px;padding-inline:14px;margin:9px auto -67px;border:1px solid rgba(255,255,255,.18);border-radius:99px;background:rgba(10,10,10,.72);color:white;backdrop-filter:blur(24px) saturate(180%);box-shadow:inset 0 1px rgba(255,255,255,.17),0 8px 30px #0002}.spatial-brand{display:flex;align-items:center;gap:9px;color:inherit;text-decoration:none;font-size:24px;font-weight:700;letter-spacing:-.05em}.spatial-brand img{width:38px;height:38px;object-fit:contain}.spatial-nav nav{display:flex;gap:9px}.spatial-nav nav>a{display:grid;place-items:center;min-height:40px;padding:0 18px;border:1px solid rgba(255,255,255,.5);border-radius:99px;color:white;text-decoration:none;font-size:13px;font-weight:700;transition:transform .35s var(--spring)}.spatial-nav .nav-login{border-color:var(--electric);background:var(--electric);color:#0a0a0a}.spatial-nav nav>a:hover{transform:translateY(-2px)}
      .spatial-section{position:relative;display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:clamp(28px,7vw,120px);min-height:100svh;padding:calc(72px + 5vh) clamp(24px,8vw,144px) 6vh;isolation:isolate}.spatial-hero,.spatial-trust{background:var(--electric);color:var(--obsidian)}.spatial-hero:before{position:absolute;z-index:-1;inset:auto auto -30vw -18vw;width:65vw;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,#fff8,transparent 68%);content:''}.spatial-copy{max-width:680px}.spatial-kicker{display:flex;align-items:center;gap:9px;font-size:12px;font-weight:700}.spatial-kicker>i{width:9px;height:9px;border-radius:50%;background:#fa3346;animation:pulse 1.7s infinite}.spatial-copy h1,.spatial-copy h2{margin:22px 0 18px;font-size:clamp(46px,7.3vw,104px);font-weight:700;line-height:1.05;letter-spacing:-.055em}.spatial-copy h1 span{display:block;overflow:hidden;animation:headline-in .8s var(--spring) both}.spatial-copy h1 span:nth-child(2){animation-delay:.12s}.spatial-copy>p{max-width:610px;margin:0;font-size:clamp(16px,1.65vw,21px);line-height:1.8;opacity:.78}.hero-deal{display:flex;align-items:center;gap:15px;width:max-content;max-width:100%;margin-top:25px;padding:14px 18px;border:1px solid #0a0a0a2b;border-radius:19px;background:#fff5;backdrop-filter:blur(24px) saturate(180%);box-shadow:inset 0 1px #ffffffaa,0 15px 40px #403d0015}.hero-deal>div{display:grid;gap:4px}.hero-deal small{font-size:10px;opacity:.65}.hero-deal del{font-size:18px;font-weight:600;opacity:.58}.deal-now strong{font-size:clamp(19px,2.4vw,28px)}.qr-cta,.trust-qr{display:flex;align-items:center;gap:12px;width:max-content;max-width:100%;margin-top:16px;padding:8px 14px 8px 8px;border:1px solid #0a0a0a30;border-radius:18px;background:#ffffff87;color:#0a0a0a;text-decoration:none;backdrop-filter:blur(24px) saturate(180%);box-shadow:inset 0 1px #ffffffb5;transition:transform .35s var(--spring)}.qr-cta:hover,.trust-qr:hover{transform:translateY(-3px)}.qr-cta img,.trust-qr img{border-radius:9px}.qr-cta span{display:grid;gap:3px}.qr-cta b,.trust-qr b{font-size:13px}.qr-cta small{font-size:10px;opacity:.64}
      .phone-stage{position:relative;display:grid;place-items:center;min-height:min(680px,74vh);perspective:1100px}.phone-shell{position:relative;width:min(330px,65vw);padding:9px;border:1px solid #ffffffb5;border-radius:48px;background:linear-gradient(140deg,#fff,#999 15%,#151515 38%,#ddd 55%,#393939 77%,#fff);box-shadow:0 45px 95px #25210045,inset 0 0 0 1px #fff7;transform:rotateY(-13deg) rotateZ(-6deg);animation:levitate 6s ease-in-out infinite;transition:transform .65s var(--spring)}.phone-shell:hover{transform:rotateY(-4deg) rotateZ(-2deg) translateY(-8px)}.phone-island{position:absolute;z-index:2;top:16px;left:50%;width:92px;height:25px;border-radius:20px;background:#080808;transform:translateX(-50%)}.phone-screen{overflow:hidden;min-height:560px;padding:46px 13px 14px;border-radius:39px;background:#121214;color:white}.phone-top{display:flex;justify-content:space-between;padding:0 7px 14px;font-size:13px}.phone-top span{color:#ff4858;font-size:10px}.phone-product{position:relative;display:grid;place-items:center;height:300px;overflow:hidden;border-radius:26px}.phone-product img{object-fit:cover}.phone-product>span{font-size:100px}.phone-product>b{position:absolute;right:12px;bottom:12px;padding:7px 11px;border:1px solid #ffffff30;border-radius:99px;background:#111b;color:var(--electric);backdrop-filter:blur(14px)}.phone-bid{display:grid;grid-template-columns:1fr auto;gap:4px;margin-top:14px;padding:12px;border:1px solid #ffffff20;border-radius:17px;background:#1d1d20}.phone-bid small{grid-column:1;color:#aaa;font-size:9px}.phone-bid strong{font-size:19px}.phone-bid a{grid-column:2;grid-row:1/3;display:grid;place-items:center;padding:0 11px;border-radius:12px;background:var(--electric);color:#111;text-decoration:none;font-size:11px;font-weight:700}.float-pill{position:absolute;z-index:3;display:flex;align-items:center;gap:8px;padding:12px 15px;border:1px solid #ffffff30;border-radius:99px;background:#171719de;box-shadow:0 14px 35px #0003;backdrop-filter:blur(24px) saturate(180%);font-size:12px;animation:drift 5s ease-in-out infinite}.float-reactions{top:19%;right:-3%}.float-price{bottom:18%;left:-4%}.float-price i{width:7px;height:7px;border-radius:50%;background:#ff3b4d}.float-pill b{color:var(--electric)}
      .spatial-auction{background:radial-gradient(ellipse at 24% 58%,#242424,transparent 38%),var(--obsidian)}.spatial-auction .spatial-copy h2,.spatial-wholesale .spatial-copy h2,.spatial-trust .spatial-copy h2{font-size:clamp(42px,6.2vw,82px)}.auction-visual{display:grid;place-items:center}.auction-grid{position:relative;display:grid;place-items:center;width:min(100%,620px);min-height:500px;overflow:hidden;border:1px solid #ffffff1c;border-radius:34px;background:linear-gradient(145deg,#18181a,#0d0d0f 72%);box-shadow:inset 0 1px #ffffff24,0 35px 90px #0008}.auction-grid:before{position:absolute;inset:0;background:radial-gradient(circle at 50% 48%,#fff1,transparent 43%);content:''}.auction-live,.auction-clock{position:absolute;top:20px;padding:9px 13px;border:1px solid #ffffff1a;border-radius:99px;background:#ffffff0a;font-size:11px}.auction-live{left:20px;color:#ff5260}.auction-clock{right:20px;color:#ddd;font-variant-numeric:tabular-nums}.auction-center{position:relative;z-index:1;display:grid;justify-items:center;text-align:center}.auction-orbit{display:grid;width:104px;height:104px;place-items:center;border:1px solid #fff3;border-radius:50%;background:#fff1;color:var(--electric);font-size:44px;box-shadow:0 0 80px #fff2;animation:glow 3s ease-in-out infinite}.auction-center h3{margin:16px 0 2px;font-size:25px}.auction-center p{max-width:280px;color:#aaa}.auction-center>strong{color:var(--electric);font-size:27px}.auction-center>a{padding:11px 16px;border-radius:99px;background:var(--electric);color:#111;text-decoration:none;font-size:12px;font-weight:700}.auction-float{position:absolute;z-index:2;display:flex;align-items:center;gap:8px;padding:8px;border:1px solid #fff3;border-radius:16px;background:#222c;backdrop-filter:blur(16px);animation:drift 6s ease-in-out infinite}.auction-float img{border-radius:10px;object-fit:cover}.auction-float>span{font-size:25px}.auction-float:nth-last-child(1){top:20%;right:8%}.auction-float:nth-last-child(2){bottom:15%;left:7%;animation-delay:-2s}.auction-float:nth-last-child(3){bottom:19%;right:6%;animation-delay:-4s}.auction-facts{display:flex;flex-wrap:wrap;gap:15px;margin-top:23px}.auction-facts span{color:#ddd;font-size:12px}.auction-facts span:first-letter{color:var(--electric)}.dark-cta{display:inline-flex;margin-top:24px;padding:13px 18px;border:1px solid #ffffff3a;border-radius:99px;background:#ffffff0a;color:white;text-decoration:none;font-size:13px;backdrop-filter:blur(24px)}
      .spatial-wholesale{grid-template-columns:.86fr 1.14fr;gap:clamp(30px,7vw,105px);background:radial-gradient(ellipse at 75% 42%,#1b1b1d,transparent 43%),var(--obsidian)}.spatial-search{display:flex;align-items:center;gap:12px;margin-top:27px;padding:7px 8px 7px 17px;border:1px solid #ffffff30;border-radius:99px;background:#ffffff10;box-shadow:inset 0 1px #ffffff1c;backdrop-filter:blur(24px) saturate(180%)}.spatial-search input{flex:1;min-width:0;height:44px;border:0;outline:0;background:transparent;color:white;font:inherit;font-size:13px}.spatial-search button{width:42px;height:42px;border:0;border-radius:50%;background:var(--electric);color:#111}.bento-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px;min-height:500px}.bento-card{position:relative;display:flex;align-items:flex-end;min-height:225px;overflow:hidden;padding:16px;border:1px solid #ffffff24;border-radius:24px;background:linear-gradient(145deg,#25252a,#101012);color:white;text-decoration:none;box-shadow:inset 0 1px #ffffff24;transition:transform .5s var(--spring),border-color .5s var(--spring)}.bento-card:hover{z-index:2;transform:translateY(-5px) scale(1.015);border-color:#fff8}.bento-card:after{position:absolute;inset:0;background:linear-gradient(0deg,#000d,transparent 65%);content:''}.bento-card img{object-fit:cover;transition:transform .7s var(--spring)}.bento-card:hover img{transform:scale(1.04)}.bento-icon,.bento-tag,.bento-bottom{position:relative;z-index:1}.bento-icon{position:absolute;top:16px;right:16px;font-size:42px}.bento-tag{position:absolute;top:15px;left:15px;padding:7px 10px;border:1px solid #fff4;border-radius:99px;background:#ffffff18;font-size:10px;backdrop-filter:blur(12px)}.bento-bottom{display:grid;gap:4px}.bento-bottom b{font-size:18px}.bento-bottom small{font-size:12px}
      .spatial-trust{padding-bottom:100px}.trust-steps{display:flex;gap:18px;margin-top:25px}.trust-steps span{display:grid;justify-items:center;gap:8px;font-size:10px;font-weight:600}.trust-steps b{display:grid;width:35px;height:35px;place-items:center;border:1px solid #0a0a0a55;border-radius:50%}.trust-product{position:relative;display:grid;place-items:center;min-height:500px}.trust-product-image{width:min(100%,500px);height:auto;max-height:570px;object-fit:contain;filter:drop-shadow(0 35px 35px #322f003d);animation:levitate 7s ease-in-out infinite}.trust-product-fallback{font-size:180px;animation:levitate 7s ease-in-out infinite}.trust-stamp{position:absolute;top:12%;left:1%;display:grid;width:128px;height:128px;place-items:center;border-radius:50%;background:#0a0a0a;color:var(--electric);box-shadow:0 18px 42px #302d002a}.trust-stamp svg{position:absolute;inset:0;width:100%;height:100%;animation:rotate 22s linear infinite}.trust-stamp text{fill:var(--electric);font-size:9px;font-weight:700}.trust-stamp>span{font-size:37px}.trust-caption{position:absolute;right:0;bottom:10%;display:grid;grid-template-columns:auto 1fr;gap:3px 10px;padding:12px 15px;border:1px solid #ffffff45;border-radius:17px;background:#fff9;backdrop-filter:blur(24px) saturate(180%);box-shadow:inset 0 1px white}.trust-caption b{font-size:12px}.trust-caption small{font-size:10px;opacity:.68}.spatial-footer{position:absolute;right:clamp(24px,8vw,144px);bottom:0;left:clamp(24px,8vw,144px);display:flex;align-items:center;justify-content:space-between;gap:20px;padding:18px 0;border-top:1px solid #0a0a0a2b}.spatial-footer .spatial-brand{font-size:16px}.spatial-footer nav{display:flex;gap:20px}.spatial-footer nav a,.spatial-footer>small{color:#111;text-decoration:none;font-size:11px;opacity:.72}
      .spatial-reveal{opacity:0;transform:translateY(24px);transition:opacity .8s var(--spring),transform .8s var(--spring)}.spatial-reveal.is-visible{opacity:1;transform:translateY(0)}.phone-stage.spatial-reveal{transition-delay:.12s}.bento-grid.is-visible .bento-card{animation:card-in .8s var(--spring) both}.bento-grid.is-visible .bento-card:nth-child(2){animation-delay:.08s}.bento-grid.is-visible .bento-card:nth-child(3){animation-delay:.16s}.bento-grid.is-visible .bento-card:nth-child(4){animation-delay:.24s}@keyframes pulse{50%{box-shadow:0 0 0 8px #fa334600}}@keyframes headline-in{from{opacity:0;transform:translateY(105%)}to{opacity:1;transform:translateY(0)}}@keyframes levitate{0%,100%{translate:0 0}50%{translate:0 -13px}}@keyframes drift{0%,100%{translate:0 0}50%{translate:0 -8px}}@keyframes glow{50%{box-shadow:0 0 100px #fff3;transform:scale(1.04)}}@keyframes rotate{to{transform:rotate(360deg)}}@keyframes card-in{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
      @media(max-width:850px){.spatial-section{gap:28px;padding-inline:5vw}.spatial-copy h1{font-size:clamp(42px,7.5vw,70px)}.phone-shell{width:min(290px,56vw)}.phone-screen{min-height:500px}.phone-product{height:260px}.auction-grid{min-height:430px}.bento-grid{min-height:420px}.bento-card{min-height:195px}}
      @media(max-width:620px){.spatial-nav{height:62px;padding-inline:17px;margin-bottom:-62px}.spatial-brand{gap:5px;font-size:20px}.spatial-brand img{width:31px;height:31px}.spatial-nav nav{gap:6px}.spatial-nav nav>a{min-height:36px;padding-inline:13px;font-size:11px}.spatial-section{display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:20px;min-height:100svh;padding:86px 20px 34px}.spatial-copy h1,.spatial-copy h2{margin:16px 0 12px;font-size:clamp(42px,11.2vw,66px);line-height:1.06}.spatial-copy>p{font-size:14px;line-height:1.8}.spatial-kicker{font-size:10px}.hero-deal{gap:10px;margin-top:18px;padding:11px 13px;border-radius:16px}.hero-deal del{font-size:15px}.deal-now strong{font-size:20px}.qr-cta{margin-top:12px}.qr-cta img{width:50px;height:50px}.qr-cta b{font-size:11px}.phone-stage{min-height:390px}.phone-shell{width:min(250px,62vw);padding:7px;border-radius:39px}.phone-screen{min-height:420px;padding:39px 10px 10px;border-radius:32px}.phone-island{top:12px;width:75px;height:20px}.phone-product{height:220px;border-radius:20px}.phone-product>span{font-size:75px}.float-pill{padding:9px 11px;font-size:10px}.float-reactions{top:13%;right:0}.float-price{bottom:10%;left:0}.spatial-auction{flex-direction:column-reverse}.auction-grid{min-height:365px;border-radius:25px}.auction-live,.auction-clock{top:13px;padding:7px 9px;font-size:9px}.auction-live{left:12px}.auction-clock{right:12px}.auction-orbit{width:76px;height:76px;font-size:32px}.auction-center h3{font-size:20px}.auction-center p{font-size:11px}.auction-center>strong{font-size:21px}.auction-center>a{padding:9px 12px;font-size:10px}.auction-float{gap:5px;padding:6px;border-radius:12px}.auction-float img{width:36px;height:36px}.auction-float b{font-size:9px}.auction-facts{gap:9px 12px;margin-top:15px}.auction-facts span{font-size:10px}.dark-cta{margin-top:14px;padding:10px 14px;font-size:11px}.spatial-wholesale{gap:22px}.spatial-search{margin-top:16px}.spatial-search input{height:38px;font-size:11px}.spatial-search button{width:37px;height:37px}.bento-grid{min-height:370px;gap:8px}.bento-card{min-height:170px;padding:11px;border-radius:18px}.bento-icon{top:11px;right:11px;font-size:32px}.bento-tag{top:10px;left:10px;padding:5px 7px;font-size:8px}.bento-bottom b{font-size:14px}.bento-bottom small{font-size:10px}.spatial-trust{padding-bottom:105px}.trust-steps{gap:12px;margin-top:17px}.trust-steps span{font-size:9px}.trust-steps b{width:30px;height:30px}.trust-qr{margin-top:15px}.trust-product{min-height:300px}.trust-product-image{width:min(90%,330px);max-height:350px}.trust-product-fallback{font-size:130px}.trust-stamp{top:6%;left:0;width:85px;height:85px}.trust-stamp>span{font-size:27px}.trust-caption{right:0;bottom:5%;padding:9px 11px}.spatial-footer{right:20px;left:20px;flex-wrap:wrap;gap:9px;padding:12px 0}.spatial-footer nav{gap:12px}.spatial-footer nav a,.spatial-footer>small{font-size:9px}}
      @media(prefers-reduced-motion:reduce){.spatial-home *,.spatial-home *:before,.spatial-home *:after{animation-duration:.01ms!important;animation-iteration-count:1!important;scroll-behavior:auto!important;transition-duration:.01ms!important}.spatial-reveal{opacity:1;transform:none}}
    `}</style>
  </main>;
}
