'use client';

import { useCallback, useEffect, useState } from 'react';
import { Gift, RefreshCw } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';

type Product = { id: string; title: string };
type Giveaway = { id: string; title: string; prize: string; ends_at: string; status: string; winner_id: string | null };
export function MerchantGiveawayManager() {
  const ar = useLocale() === 'ar';
  const [products, setProducts] = useState<Product[]>([]);
  const [giveaways, setGiveaways] = useState<Giveaway[]>([]);
  const [listing, setListing] = useState('');
  const [title, setTitle] = useState('');
  const [prize, setPrize] = useState('');
  const [minutes, setMinutes] = useState('5');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(0);
  const refresh = useCallback(async () => {
    const db = getSupabase(); if (!db) return;
    const { data: userData } = await db.auth.getUser(); if (!userData.user) return;
    const [items, events] = await Promise.all([
      db.from('listings').select('id,title').eq('owner_id', userData.user.id).eq('status', 'active').eq('is_sample', false).order('created_at', { ascending: false }).limit(50),
      db.from('live_cash_giveaways').select('id,title,prize,ends_at,status,winner_id').eq('seller_id', userData.user.id).order('created_at', { ascending: false }).limit(10),
    ]);
    const rows = (items.data || []) as Product[]; setProducts(rows); if (!listing && rows[0]) setListing(rows[0].id);
    setGiveaways((events.data || []) as Giveaway[]);
  }, [listing]);
  useEffect(() => {
    const start = window.setTimeout(() => { void refresh(); }, 0);
    const clock = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => { window.clearTimeout(start); window.clearInterval(clock); };
  }, [refresh]);
  async function create() {
    const db = getSupabase(); if (!db || !listing || title.trim().length < 3 || prize.trim().length < 3) return;
    setBusy(true); setNotice('');
    const { error } = await db.rpc('create_live_cash_giveaway_v1', { p_listing: listing, p_title: title.trim(), p_prize: prize.trim(), p_minutes: Number(minutes) });
    setNotice(error ? (ar ? 'تعذر إطلاق السحب. تحقق من المنتج والبيانات.' : 'Could not launch the giveaway. Check the listing and details.') : (ar ? 'تم إطلاق السحب وفتح المشاركة.' : 'Giveaway is live and accepting entries.'));
    if (!error) { setTitle(''); setPrize(''); await refresh(); }
    setBusy(false);
  }
  async function draw(id: string) {
    const db = getSupabase(); if (!db) return;
    setBusy(true);
    const { data, error } = await db.rpc('draw_live_cash_giveaway_v1', { p_giveaway: id });
    setNotice(error ? (ar ? 'ينتهي السحب قبل اختيار الفائز.' : 'The giveaway must end before drawing a winner.') : data ? (ar ? `تم اختيار الفائز ${String(data).slice(0, 8)}.` : `Winner selected: ${String(data).slice(0, 8)}.`) : (ar ? 'انتهى السحب دون مشاركين.' : 'Giveaway closed with no entries.'));
    await refresh(); setBusy(false);
  }
  return <section className="merchant-card merchant-giveaway-manager"><header><span><Gift size={20}/></span><div><h2>{ar ? 'سحوبات حدث سبوبة' : 'SBOBA Flash giveaways'}</h2><p className="muted">{ar ? 'أطلق سحباً على منتج فعلي. المشاركة مرة واحدة، واختيار الفائز متاح بعد انتهاء الوقت.' : 'Run a giveaway tied to a real listing. Entries are limited to one per person; draw after it ends.'}</p></div><button className="pill" type="button" onClick={() => void refresh()} aria-label={ar ? 'تحديث السحوبات' : 'Refresh giveaways'}><RefreshCw size={15}/></button></header>
    <label>{ar ? 'المنتج المرتبط' : 'Related listing'}<select className="field" value={listing} onChange={event => setListing(event.target.value)}>{products.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
    <label>{ar ? 'عنوان السحب' : 'Giveaway title'}<input className="field" maxLength={120} value={title} onChange={event => setTitle(event.target.value)} placeholder={ar ? 'مثال: هدية حدث سبوبة' : 'Example: SBOBA Flash gift'}/></label>
    <label>{ar ? 'الجائزة' : 'Prize'}<input className="field" maxLength={200} value={prize} onChange={event => setPrize(event.target.value)} placeholder={ar ? 'اكتب الجائزة كما هي' : 'Describe the prize clearly'}/></label>
    <label>{ar ? 'مدة المشاركة' : 'Entry window'}<select className="field" value={minutes} onChange={event => setMinutes(event.target.value)}>{['1','5','10','15','30','60'].map(value => <option key={value} value={value}>{value} {ar ? 'دقيقة' : 'minutes'}</option>)}</select></label>
    <button className="primary" type="button" disabled={busy || !products.length || title.trim().length < 3 || prize.trim().length < 3} onClick={() => void create()}>{ar ? 'أطلق السحب' : 'Launch giveaway'}</button>
    {!products.length && <p className="muted">{ar ? 'أضف منتجاً فعلياً أولاً لإطلاق سحب.' : 'Publish a real listing before launching a giveaway.'}</p>}
    {giveaways.map(event => <article className="merchant-giveaway-row" key={event.id}><div><strong>{event.title}</strong><small>{event.prize} · {new Date(event.ends_at).toLocaleString(ar ? 'ar-EG' : 'en-US')}</small></div>{event.status === 'live' && now > 0 && Date.parse(event.ends_at) <= now ? <button className="secondary" type="button" disabled={busy} onClick={() => void draw(event.id)}>{ar ? 'اختر الفائز' : 'Draw winner'}</button> : <span>{event.status === 'closed' ? (event.winner_id ? (ar ? `الفائز ${event.winner_id.slice(0, 8)}` : `Winner ${event.winner_id.slice(0, 8)}`) : (ar ? 'انتهى دون مشاركين' : 'Closed without entries')) : (ar ? 'مفتوح' : 'Live')}</span>}</article>)}
    {notice && <p className="muted" role="status">{notice}</p>}
  </section>;
}
