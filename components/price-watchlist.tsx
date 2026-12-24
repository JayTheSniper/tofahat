'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useCallback, useEffect, useState } from 'react';
import { Bell, BellRing, Eye, EyeOff, Trash2 } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { readWatchlist, toggleWatchedListing, watchlistEventName, writeWatchlist, type WatchedListing } from '@/lib/price-watchlist';
import { useLocale } from './site';

function money(value: number, currency: string, ar: boolean) {
  return new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value / 100);
}

export function WatchPriceButton({ item }: { item: { id: string; title: string; price_piasters: number; currency: string; image_url?: string } }) {
  const ar = useLocale() === 'ar';
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const sync = () => setSaved(readWatchlist().some(row => row.id === item.id));
    sync();
    window.addEventListener(watchlistEventName(), sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(watchlistEventName(), sync); window.removeEventListener('storage', sync); };
  }, [item.id]);
  return <button type="button" className={'watch-price-button' + (saved ? ' is-watching' : '')} aria-pressed={saved}
    onClick={() => setSaved(toggleWatchedListing({ id: item.id, title: item.title, pricePiasters: item.price_piasters, currency: item.currency, imageUrl: item.image_url }))}>
    {saved ? <BellRing size={16} /> : <Bell size={16} />}{saved ? (ar ? 'تتابع السعر' : 'Watching price') : (ar ? 'تابع السعر' : 'Watch price')}
  </button>;
}

type LiveListing = { id: string; title: string; price_piasters: number; currency: string; image_url: string | null; status: string };

export function PriceWatchlistPage() {
  const ar = useLocale() === 'ar';
  const [saved, setSaved] = useState<WatchedListing[]>([]);
  const [current, setCurrent] = useState<LiveListing[]>([]);
  const [message, setMessage] = useState('');
  const [notifications, setNotifications] = useState(false);
  const syncSaved = useCallback(() => setSaved(readWatchlist()), []);
  const refresh = useCallback(async () => {
    const ids = readWatchlist().map(row => row.id);
    if (!ids.length) { setCurrent([]); return; }
    const db = getSupabase();
    if (!db) { setCurrent([]); return; }
    const { data, error } = await db.from('listings').select('id,title,price_piasters,currency,image_url,status').in('id', ids).eq('status', 'active').eq('is_sample', false);
    if (error) { setMessage(ar ? 'تعذر تحديث الأسعار الآن.' : 'Prices could not be refreshed right now.'); return; }
    const rows = (data || []) as LiveListing[];
    setCurrent(rows);
    const latest = new Map(rows.map(row => [row.id, row]));
    const old = readWatchlist();
    const dropped: Array<{ title: string; before: number; now: number; currency: string }> = [];
    const next = old.map(row => {
      const actual = latest.get(row.id);
      if (!actual) return row;
      const now = Number(actual.price_piasters);
      if (now < row.pricePiasters) dropped.push({ title: actual.title, before: row.pricePiasters, now, currency: actual.currency || row.currency });
      return { ...row, title: actual.title, currency: actual.currency || row.currency, imageUrl: actual.image_url || row.imageUrl,
        pricePiasters: now < row.pricePiasters ? now : row.pricePiasters,
        priceDroppedAt: now < row.pricePiasters ? Date.now() : row.priceDroppedAt };
    });
    if (dropped.length) {
      writeWatchlist(next);
      setSaved(next);
      setMessage(ar ? `انخفض سعر ${dropped.length} من المنتجات التي تتابعها.` : `Price dropped on ${dropped.length} item${dropped.length === 1 ? '' : 's'} you follow.`);
      if (notifications && 'Notification' in window && Notification.permission === 'granted') {
        const first = dropped[0];
        try { new Notification(ar ? 'انخفض سعر منتج تتابعه ⚡' : 'A watched price dropped ⚡', { body: `${first.title}: ${money(first.before, first.currency, ar)} → ${money(first.now, first.currency, ar)}` }); } catch {}
      }
    }
  }, [ar, notifications]);
  useEffect(() => {
    const start = window.setTimeout(() => { syncSaved(); void refresh(); }, 0);
    window.addEventListener(watchlistEventName(), syncSaved);
    window.addEventListener('storage', syncSaved);
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 30_000);
    return () => { window.clearTimeout(start); window.removeEventListener(watchlistEventName(), syncSaved); window.removeEventListener('storage', syncSaved); window.clearInterval(timer); };
  }, [refresh, syncSaved]);
  async function enableNotifications() {
    if (!('Notification' in window)) { setMessage(ar ? 'إشعارات المتصفح غير مدعومة.' : 'Browser notifications are not supported.'); return; }
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    setNotifications(permission === 'granted');
    setMessage(permission === 'granted' ? (ar ? 'ستصلك تنبيهات السعر أثناء فتح فوموديل.' : 'Price alerts are on while FomoDeal is open.') : (ar ? 'لم يتم تفعيل التنبيهات.' : 'Notifications were not enabled.'));
  }
  const byId = new Map(current.map(row => [row.id, row]));
  return <main className="watchlist-page" dir={ar ? 'rtl' : 'ltr'}>
    <header className="watchlist-heading"><span><BellRing size={22} /></span><div><p className="eyebrow">{ar ? 'قائمة المتابعة' : 'PRICE WATCHLIST'}</p><h1>{ar ? 'تابع الأسعار التي تهمك' : 'Follow the prices that matter'}</h1><p>{ar ? 'تُحدّث الأسعار من عروض المتاجر الفعلية أثناء فتح التطبيق.' : 'Prices refresh from real store listings while the app is open.'}</p></div></header>
    <div className="watchlist-toolbar"><button className="secondary" type="button" onClick={() => void enableNotifications()}>{notifications ? <BellRing size={16} /> : <Bell size={16} />}{notifications ? (ar ? 'تنبيهات السعر مفعّلة' : 'Price alerts on') : (ar ? 'فعّل تنبيهات السعر' : 'Enable price alerts')}</button><button className="pill" type="button" onClick={() => void refresh()}>{ar ? 'تحديث الأسعار' : 'Refresh prices'}</button></div>
    {message && <p className="watchlist-message" role="status">{message}</p>}
    {!saved.length ? <section className="watchlist-empty"><EyeOff size={28}/><h2>{ar ? 'قائمة المتابعة فارغة' : 'Your watchlist is empty'}</h2><p>{ar ? 'اضغط «تابع السعر» على أي منتج لتعرف إذا انخفض سعره.' : 'Tap “Watch price” on a product to track its price.'}</p><Link className="primary" href="/market">{ar ? 'استكشف السوق' : 'Explore the market'}</Link></section> : <section className="watchlist-grid">{saved.map(row => {
      const live = byId.get(row.id), price = live ? Number(live.price_piasters) : row.pricePiasters;
      const dropped = Boolean(row.priceDroppedAt) || price < row.pricePiasters;
      return <article key={row.id} className="watchlist-card"><div className="watchlist-card-top">{row.imageUrl ? <Image src={row.imageUrl} alt="" width={62} height={62} unoptimized /> : <span><Eye size={20}/></span>}<div><strong>{live?.title || row.title}</strong><small>{live ? (ar ? 'سعر المتجر الآن' : 'Current store price') : (ar ? 'المنتج لم يعد متاحاً' : 'Listing is no longer available')}</small></div><button className="watchlist-remove" type="button" aria-label={ar ? 'إزالة من المتابعة' : 'Remove from watchlist'} onClick={() => writeWatchlist(readWatchlist().filter(item => item.id !== row.id))}><Trash2 size={17}/></button></div>
        <div className="watchlist-price-row"><strong>{money(price, live?.currency || row.currency, ar)}</strong>{dropped && <span>{ar ? 'انخفض السعر ⚡' : 'Price dropped ⚡'}</span>}</div>
        {live && <Link className="primary" href={'/item/' + encodeURIComponent(row.id)}>{ar ? 'عرض المنتج' : 'View item'}</Link>}
      </article>;
    })}</section>}
  </main>;
}
