'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { BadgeCheck, BellRing, CalendarDays, Play, Search, ShoppingBag, Star, UserRound } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { FomoBoost, LaunchResultNotice } from './fomo-boost';
import { ShareButton } from './share-button';
import { ReelAction } from './reel-action';

type ReviewReply = { id: string; body: string; created_at: string };
type Review = { id: string; rating: number; title: string; body: string; media_urls?: string[]; is_verified_qr_purchase?: boolean; replies?: ReviewReply[] };
type Reputation = { id: string; handle?: string; name: string; city: string; avatar_url: string | null; reviewers: number; rating: number | null; community_verified: boolean; completed_deals?: number; partner_rank?: string; reviews: Review[] };
type Post = { id: string; title: string; image_url: string; video_url: string | null; created_at: string; market_category?: string | null; price_piasters?: number | null; currency?: string | null; certified_at?: string | null };
type Show = { id: string; listing_id: string; title: string; city?: string; category?: string; starts_at?: string; ends_at?: string; start_piasters?: number; highest_piasters?: number | null; seller_id?: string; seller_name?: string; image_url?: string | null; video_url?: string | null };
type ProfileTab = 'shop' | 'shows' | 'reviews' | 'clips';

export function PublicProfile({ id, byHandle = false }: { id: string; byHandle?: boolean }) {
  const ar = useLocale() === 'ar';
  const [profile, setProfile] = useState<Reputation | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [shows, setShows] = useState<Show[]>([]);
  const [tab, setTab] = useState<ProfileTab>('shop');
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(0);
  const [paidVerified, setPaidVerified] = useState(false);
  const [following, setFollowing] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'newest' | 'price-low' | 'price-high'>('newest');
  const [viewerId, setViewerId] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusy, setReplyBusy] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const db = getSupabase();
    if (!db) { setLoaded(true); return; }
    const [authResult, reputationResult, marketResult] = await Promise.all([
      db.auth.getUser(),
      byHandle ? db.rpc('market_reputation_by_handle_v1', { p_handle: id }) : db.rpc('market_reputation_v1', { p_id: id }),
      fetch('/api/market', { cache: 'no-store' }).then(async response => response.ok ? await response.json() as { auctions?: Show[]; server_now?: string } : { auctions: [] as Show[], server_now: undefined as string | undefined }).catch(() => ({ auctions: [] as Show[], server_now: undefined as string | undefined })),
    ]);
    const reputation = (reputationResult.data || null) as Reputation | null;
    setNow(Date.parse(marketResult.server_now || '') || 0);
    setViewerId(authResult.data.user?.id || '');
    const content = reputation?.id ? await db.from('listings').select('id,title,image_url,video_url,created_at,market_category,price_piasters,currency,certified_at').eq('owner_id', reputation.id).eq('status', 'active').eq('is_sample', false).order('created_at', { ascending: false }).limit(60) : null;
    if (reputation?.id) {
      try {
        const response = await fetch('/api/monetization/status?userId=' + encodeURIComponent(reputation.id));
        const result = await response.json() as { verified: boolean };
        setPaidVerified(result.verified === true);
      } catch { setPaidVerified(false); }
      setFollowing(window.localStorage.getItem('sboba-following-v1:' + reputation.id) === '1');
    }
    const sellerShows = (marketResult.auctions || []).filter(show => show.seller_id === reputation?.id) as Show[];
    setProfile(reputation);
    setPosts((content?.data || []) as Post[]);
    setShows(sellerShows);
    setLoaded(true);
  }, [id, byHandle]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => void load().catch(() => { if (active) setLoaded(true); }));
    return () => { active = false; };
  }, [load]);

  const visiblePosts = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    const result = posts.filter(post => !normalized || `${post.title} ${post.market_category || ''}`.toLocaleLowerCase().includes(normalized));
    if (sort !== 'newest') result.sort((a, b) => sort === 'price-low' ? Number(a.price_piasters || 0) - Number(b.price_piasters || 0) : Number(b.price_piasters || 0) - Number(a.price_piasters || 0));
    return result;
  }, [posts, query, sort]);

  if (!loaded) return <p role="status">{ar ? 'جار التحميل…' : 'Loading…'}</p>;
  if (!profile) return <section className="panel wallet-instant-access"><div><p className="eyebrow">{ar ? 'وصول سريع' : 'INSTANT ACCESS'}</p><h1>{ar ? 'أهلاً بك في سبوبة' : 'Welcome to SBOBA'}</h1><p className="muted">{ar ? 'هذا الملف غير متاح حالياً. يمكنك متابعة الطلبات أو بدء استخدام خدمات سبوبة.' : 'This profile is not available right now. You can track orders or get started with SBOBA.'}</p></div><div className="wallet-access-actions"><Link className="primary" href="/merchants">{ar ? 'فعّل حساب متجرك · SBOBA 🏪' : 'Start your store · SBOBA 🏪'}</Link><Link className="secondary" href="/partner">{ar ? 'أنشئ بطاقة شريك لمدة ١٢ شهراً 🤝' : 'Create a 12-month partner card 🤝'}</Link><Link className="secondary" href="/wallet">{ar ? 'تابع طلباتك ورموز الاستلام' : 'Track orders and delivery codes'}</Link></div></section>;

  const db = getSupabase();
  const number = (value: number) => new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US').format(value);
  const money = (post: Post) => {
    if (!post.price_piasters) return null;
    const currency = ['EGP', 'SAR', 'AED', 'USD'].includes(String(post.currency)) ? String(post.currency) : 'EGP';
    return new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(post.price_piasters / 100);
  };
  const followingLabel = following ? (ar ? 'تتابعه' : 'Following') : (ar ? 'تابع المتجر' : 'Follow');
  function toggleFollowing() {
    if (!profile) return;
    const next = !following;
    setFollowing(next);
    window.localStorage.setItem('sboba-following-v1:' + profile.id, next ? '1' : '0');
  }
  function showDate(show: Show) {
    const value = show.starts_at || show.ends_at;
    if (!value) return ar ? 'مزاد سبوبة' : 'SBOBA auction';
    const date = new Date(value);
    return new Intl.DateTimeFormat(ar ? 'ar-EG' : 'en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', month: 'short', day: 'numeric' }).format(date);
  }
  function mediaUrl(path: string) { return db?.storage.from('review-media').getPublicUrl(path).data.publicUrl || path; }

  async function reply(reviewId: string) {
    if (!db) return;
    const body = (replyDrafts[reviewId] || '').trim();
    if (!body || body.length > 2000) { setMessage(ar ? 'اكتب رداً من ١ إلى ٢٠٠٠ حرف.' : 'Enter a reply between 1 and 2,000 characters.'); return; }
    const { data: { session } } = await db.auth.getSession();
    if (!session) { setMessage(ar ? 'سجّل الدخول للرد.' : 'Sign in to reply.'); return; }
    setReplyBusy(true); setMessage('');
    try {
      const response = await fetch('/api/reviews/reply', { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ reviewId, body }) });
      const data = await response.json() as { error?: string };
      if (!response.ok) { setMessage(data.error || (ar ? 'تعذر نشر الرد.' : 'Could not post the reply.')); return; }
      setReplyDrafts(current => ({ ...current, [reviewId]: '' })); await load();
    } catch { setMessage(ar ? 'تعذر الاتصال.' : 'Could not connect.'); }
    finally { setReplyBusy(false); }
  }

  const tabs: Array<{ id: ProfileTab; label: string; count: number }> = [
    { id: 'shop', label: ar ? 'المتجر' : 'Shop', count: posts.length },
    { id: 'shows', label: ar ? 'العروض' : 'Shows', count: shows.length },
    { id: 'reviews', label: ar ? 'التقييمات' : 'Reviews', count: profile.reviewers },
    { id: 'clips', label: ar ? 'اللقطات' : 'Clips', count: posts.filter(post => Boolean(post.video_url)).length },
  ];

  return <main className="sboba-public-profile" dir={ar ? 'rtl' : 'ltr'}>
    <div className="sboba-store-cover"><div><span className="sboba-cover-mark">S</span><strong>{ar ? 'سوق سبوبة' : 'SBOBA MARKET'}</strong></div><span className="sboba-cover-motto">{ar ? 'كل يوم لقطة جديدة ⚡' : 'A new find every day ⚡'}</span></div>
    <section className="sboba-store-card" aria-labelledby="sboba-store-title">
      <div className="sboba-store-main">
        {profile.avatar_url ? <Image className="sboba-store-avatar" src={profile.avatar_url} alt={ar ? 'صورة ' + profile.name : 'Photo of ' + profile.name} width={104} height={104} unoptimized /> : <span className="sboba-store-avatar sboba-store-avatar-empty"><UserRound size={42} /></span>}
        <div className="sboba-store-identity">
          <h1 id="sboba-store-title" dir="auto">{profile.name}</h1>
          {profile.handle && <p className="sboba-store-handle" dir="ltr">@{profile.handle}</p>}
          <div className="sboba-store-meta"><span>{ar ? 'متجر على سبوبة' : 'SBOBA seller'}</span>{profile.city && <><i /> <span>{profile.city}</span></>}{paidVerified && <strong><BadgeCheck size={15} /> SBOBA Verified</strong>}{profile.community_verified && <strong><BadgeCheck size={15} /> {ar ? 'موثوق' : 'Trusted'}</strong>}</div>
          <div className="sboba-store-rating"><strong><Star size={17} fill="currentColor" /> {profile.rating ?? '—'}</strong><span>{ar ? 'تقييمات موثقة' : 'verified reviews'}</span></div>
        </div>
        <div className="sboba-store-actions">
          <ShareButton path={profile.handle ? '/' + profile.handle : '/profile/' + profile.id} title={profile.name} shareText={ar ? 'شارك الملف' : 'Share profile'} />
          <button className={'sboba-follow-button' + (following ? ' is-following' : '')} type="button" aria-pressed={following} onClick={toggleFollowing}><BellRing size={17} />{followingLabel}</button>
        </div>
      </div>
      <div className="sboba-store-stats">
        <div><strong>{number(profile.completed_deals || 0)}</strong><span>{ar ? 'صفقة مكتملة' : 'Completed deals'}</span></div>
        <div><strong>{number(profile.reviewers)}</strong><span>{ar ? 'تقييم موثق' : 'Verified reviews'}</span></div>
        {!!profile.partner_rank && <div><strong>{profile.partner_rank}</strong><span>{ar ? 'مستوى الشريك' : 'Partner rank'}</span></div>}
      </div>
    </section>

    {viewerId === profile.id && <div className="sboba-store-owner-tools"><LaunchResultNotice userId={profile.id} /><FomoBoost listings={posts} /></div>}

    <nav className="sboba-profile-tabs" role="tablist" aria-label={ar ? 'محتوى المتجر' : 'Store content'}>
      {tabs.map(item => <button key={item.id} id={'profile-tab-' + item.id} role="tab" aria-controls={'profile-panel-' + item.id} aria-selected={tab === item.id} className={tab === item.id ? 'is-active' : ''} type="button" onClick={() => setTab(item.id)}><span>{item.label}</span><small>{number(item.count)}</small></button>)}
    </nav>

    {tab === 'shop' && <section id="profile-panel-shop" className="sboba-profile-panel" role="tabpanel" aria-labelledby="profile-tab-shop">
      <div className="sboba-profile-section-head"><div><h2>{ar ? 'منتجات المتجر' : 'Shop products'}</h2><span>{number(posts.length)} {ar ? 'منتج' : 'products'}</span></div><div className="sboba-shop-controls"><label className="sboba-shop-search"><Search size={17} /><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={ar ? 'ابحث في المتجر…' : 'Search this shop…'} aria-label={ar ? 'ابحث في المتجر' : 'Search this shop'} /></label><label className="sboba-shop-sort"><span>{ar ? 'ترتيب' : 'Sort'}</span><select value={sort} onChange={event => setSort(event.target.value as typeof sort)} aria-label={ar ? 'ترتيب المنتجات' : 'Sort products'}><option value="newest">{ar ? 'الأحدث' : 'Newest'}</option><option value="price-low">{ar ? 'الأقل سعراً' : 'Lowest price'}</option><option value="price-high">{ar ? 'الأعلى سعراً' : 'Highest price'}</option></select></label></div></div>
      <div className="sboba-shop-grid">{visiblePosts.map(post => <article className="sboba-store-product" key={post.id}><Link className="sboba-store-product-link" href={'/listing/' + post.id}>
        <div className="sboba-store-product-image">{post.image_url ? <Image src={post.image_url} alt={post.title} width={560} height={700} unoptimized /> : <ShoppingBag size={52} />}{post.certified_at && <span><BadgeCheck size={14} /> {ar ? 'موثق' : 'Verified'}</span>}</div>
        <div className="sboba-store-product-info"><h3 dir="auto">{post.title}</h3><strong>{money(post) || (ar ? 'اعرف السعر' : 'See price')}</strong><small>{post.market_category || (ar ? 'منتج سبوبة' : 'SBOBA listing')}</small></div>
      </Link>{viewerId === profile.id && !post.video_url && <ReelAction listingId={post.id} imageUrl={post.image_url} onComplete={load} />}</article>)}
        {!visiblePosts.length && <p className="sboba-profile-empty">{posts.length ? (ar ? 'لا توجد منتجات تطابق البحث.' : 'No products match your search.') : (ar ? 'لا توجد منتجات منشورة حالياً.' : 'No products are listed yet.')}</p>}
      </div>
    </section>}

    {tab === 'shows' && <section id="profile-panel-shows" className="sboba-profile-panel" role="tabpanel" aria-labelledby="profile-tab-shows">
      <div className="sboba-profile-section-head"><div><h2>{ar ? 'عروض ومزادات المتجر' : 'Store shows'}</h2><span>{number(shows.length)} {ar ? 'عرض' : 'shows'}</span></div><Link className="sboba-profile-browse-link" href="/drops">{ar ? 'اكتشف اللايف' : 'Explore live'} <span aria-hidden="true">›</span></Link></div>
      <div className="sboba-show-grid">{shows.map(show => <article className="sboba-show-card" key={show.id}><Link href={'/listing/' + show.listing_id}>
        <div className="sboba-show-art">{show.image_url ? <Image src={show.image_url} alt={show.title} width={560} height={700} unoptimized /> : <div className="sboba-show-placeholder"><CalendarDays size={36} /><span>{ar ? 'مزاد سبوبة' : 'SBOBA SHOW'}</span></div>}<span className="sboba-show-time">{show.starts_at && now > 0 && Date.parse(show.starts_at) > now ? (ar ? 'قريباً' : 'Upcoming') : (ar ? 'مباشر' : 'Live')} · {showDate(show)}</span></div>
        <div className="sboba-show-info"><h3 dir="auto">{show.title}</h3><p>{show.city || (ar ? 'على سبوبة' : 'On SBOBA')} · {ar ? 'يبدأ من' : 'Starting at'} {new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US', { style: 'currency', currency: 'EGP', maximumFractionDigits: 0 }).format((show.highest_piasters ?? show.start_piasters ?? 0) / 100)}</p></div>
      </Link></article>)}{!shows.length && <p className="sboba-profile-empty">{ar ? 'لا توجد عروض أو مزادات مجدولة لهذا المتجر حالياً.' : 'This seller has no scheduled shows right now.'}</p>}</div>
    </section>}

    {tab === 'reviews' && <section id="profile-panel-reviews" className="sboba-profile-panel" role="tabpanel" aria-labelledby="profile-tab-reviews">
      <div className="sboba-profile-section-head"><div><h2>{ar ? 'تقييمات العملاء' : 'Customer reviews'}</h2><span><Star size={16} fill="currentColor" /> {profile.rating ?? '—'} · {number(profile.reviewers)} {ar ? 'تقييم موثق' : 'verified reviews'}</span></div></div>
      <div className="sboba-profile-reviews">{profile.reviews.map(review => <article className="sboba-profile-review" key={review.id}>
        <div className="sboba-review-top"><span className="sboba-review-avatar"><UserRound size={18} /></span><div><strong>{ar ? 'عميل سبوبة' : 'SBOBA customer'}</strong>{review.is_verified_qr_purchase && <small><BadgeCheck size={13} /> {ar ? 'شراء موثق' : 'Verified purchase'}</small>}</div><span className="sboba-review-rating"><Star size={15} fill="currentColor" /> {review.rating.toFixed(1)}</span></div>
        {review.title && <h3 dir="auto">{review.title}</h3>}<p dir="auto">{review.body}</p>
        {!!review.replies?.length && <div className="sboba-review-replies">{review.replies.map(reply => <div key={reply.id}><strong>{ar ? 'رد المتجر' : 'Seller reply'}</strong><p dir="auto">{reply.body}</p></div>)}</div>}
        {viewerId === profile.id && <div className="review-reply-form"><label>{ar ? 'ردّ على هذا التقييم' : 'Reply to this review'}<textarea className="field" maxLength={2000} value={replyDrafts[review.id] || ''} onChange={event => setReplyDrafts({ ...replyDrafts, [review.id]: event.target.value })} /></label><button className="secondary" disabled={replyBusy || !(replyDrafts[review.id] || '').trim()} onClick={() => void reply(review.id)}>{ar ? 'نشر الرد' : 'Post reply'}</button></div>}
        {!!review.media_urls?.length && <div className="review-media-grid">{review.media_urls.map((path, index) => { const url = mediaUrl(path); const video = /\.(mp4|mov|webm)(\?|$)/i.test(path); return video ? <video key={path} src={url} controls playsInline preload="metadata" /> : <Image key={path} src={url} alt={(ar ? 'صورة تقييم ' : 'Review photo ') + (index + 1)} width={480} height={360} unoptimized />; })}</div>}
      </article>)}{!profile.reviews.length && <p className="sboba-profile-empty">{ar ? 'لا توجد تقييمات منشورة بعد.' : 'No published reviews yet.'}</p>}</div>
    </section>}

    {tab === 'clips' && <section id="profile-panel-clips" className="sboba-profile-panel" role="tabpanel" aria-labelledby="profile-tab-clips">
      <div className="sboba-profile-section-head"><div><h2>{ar ? 'لقطات من المتجر' : 'Seller clips'}</h2><span>{number(posts.filter(post => Boolean(post.video_url)).length)} {ar ? 'لقطة' : 'clips'}</span></div></div>
      <div className="sboba-clips-grid">{posts.filter(post => Boolean(post.video_url)).map(post => <Link className="sboba-clip-card" key={post.id} href={'/listing/' + post.id}><div>{post.image_url && <Image src={post.image_url} alt="" width={560} height={700} unoptimized />}<span className="sboba-clip-play"><Play size={21} fill="currentColor" /></span></div><strong dir="auto">{post.title}</strong><small>{ar ? 'لقطة من المتجر' : 'Seller clip'}</small></Link>)}{!posts.some(post => Boolean(post.video_url)) && <p className="sboba-profile-empty">{ar ? 'لا توجد لقطات فيديو منشورة حالياً.' : 'No video clips posted yet.'}</p>}</div>
    </section>}
    {message && <p className="panel" role="status">{message}</p>}
  </main>;
}
