'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Clock3, Share2, Users, Zap } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/market';
import { useLocale } from './site';

type Squad = { id: string; listing_id: string; share_code: string; discount_percent: number; members: number; status: 'open' | 'unlocked'; expires_at: string; discounted_price_piasters: number | null };
export function SquadDealCard({ listingId, sellerId, title, pricePiasters }: { listingId: string; sellerId: string; title: string; pricePiasters: number }) {
  const locale = useLocale(), ar = locale === 'ar';
  const router = useRouter();
  const checkoutRequest = useRef('');
  const [userId, setUserId] = useState(''), [code, setCode] = useState(''), [deal, setDeal] = useState<Squad | null>(null), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  const refresh = useCallback(async (id: string) => {
    const db = getSupabase(); if (!db) return;
    const { data, error } = await db.rpc('squad_deal_snapshot_v1', { p_deal: id });
    if (!error && data) setDeal(data as Squad);
  }, []);
  useEffect(() => {
    const db = getSupabase();
    void db?.auth.getUser().then(({ data }) => setUserId(data.user?.id || ''));
    const frame = window.requestAnimationFrame(() => {
      const invite = new URLSearchParams(window.location.search).get('squad');
      if (invite) setCode(invite.toUpperCase().slice(0, 10));
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    if (!deal || deal.status !== 'open' || userId === sellerId) return;
    const timer = window.setInterval(() => void refresh(deal.id), 5000);
    return () => clearInterval(timer);
  }, [deal, refresh, sellerId, userId]);
  async function create() {
    const db = getSupabase(); if (!db) return;
    setBusy(true); setMessage('');
    const { data, error } = await db.rpc('squad_deal_create_v1', { p_listing: listingId, p_discount: 20 });
    if (error || !data) setMessage(ar ? 'تتطلب المبادرة ٣ قطع متاحة وحساب البائع.' : 'Seller account and three available units are required.');
    else { setDeal(data as Squad); setMessage(ar ? 'تم إنشاء رابط المجموعة. شاركه مع المشترين.' : 'Squad link created. Share it with buyers.'); }
    setBusy(false);
  }
  async function join() {
    const db = getSupabase(); if (!db) return;
    if (!userId) { setMessage(ar ? 'سجّل الدخول للانضمام.' : 'Sign in to join.'); return; }
    setBusy(true); setMessage('');
    const { data, error } = await db.rpc('squad_deal_join_v1', { p_code: code });
    if (error || !data) setMessage(ar ? 'الرابط غير متاح أو انتهى.' : 'This squad invite is unavailable or expired.');
    else { const joined = data as Squad; setDeal(joined); setMessage(joined.status === 'unlocked' ? (ar ? 'اكتمل الفريق وانخفض السعر.' : 'Squad unlocked and the price dropped.') : (ar ? `انضممت · ${joined.members}/3` : `Joined · ${joined.members}/3`)); }
    setBusy(false);
  }
  async function share() {
    if (!deal) return;
    const url = new URL(`/listing/${listingId}`, window.location.origin); url.searchParams.set('squad', deal.share_code);
    try { if (navigator.share) await navigator.share({ title, url: url.toString() }); else { await navigator.clipboard.writeText(url.toString()); setMessage(ar ? 'تم نسخ الرابط.' : 'Invite link copied.'); } }
    catch { setMessage(ar ? 'تعذرت المشاركة.' : 'Share was cancelled.'); }
  }
  async function checkout() {
    const db = getSupabase(); if (!db || !deal) return;
    if (!checkoutRequest.current) checkoutRequest.current = crypto.randomUUID();
    setBusy(true);
    const { data, error } = await db.rpc('squad_deal_checkout_v1', { p_deal: deal.id, p_request: checkoutRequest.current });
    if (error || !data) setMessage(ar ? 'تعذر إنشاء الطلب. حدّث حالة المخزون.' : 'Could not create the order. Refresh the inventory.');
    else router.push(`/wallet?order=${encodeURIComponent(data as string)}`);
    setBusy(false);
  }
  return <section className="squad-deal-card">
    <p className="eyebrow"><Users size={16}/>{ar ? 'اشترِ مع شلّتك' : 'Squad price slash'}</p>
    {!deal && userId === sellerId && <button className="secondary" disabled={busy} onClick={() => void create()}><Zap size={15}/>{ar ? 'أنشئ عرض ٢٠٪ · ١٥ دقيقة' : 'Create 20% offer · 15 min'}</button>}
    {!deal && userId !== sellerId && <div className="actions"><input className="field" dir="ltr" maxLength={10} placeholder={ar ? 'رمز دعوة المجموعة' : 'Squad invite code'} value={code} onChange={event => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))}/><button className="secondary" disabled={busy || code.length < 6} onClick={() => void join()}>{ar ? 'انضم' : 'Join'}</button></div>}
    {deal && <><div className="squad-progress"><strong><Users size={16}/>{deal.members}/3</strong><span>{deal.status === 'unlocked' ? (ar ? `انخفض السعر ${deal.discount_percent}٪` : `${deal.discount_percent}% price slash unlocked`) : (ar ? 'عند انضمام ٣ مشترين ينخفض السعر' : 'Three buyers unlock the markdown')}</span><small><Clock3 size={14}/>{new Date(deal.expires_at).toLocaleTimeString(ar ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' })}</small></div>
      <div className="actions"><button className="secondary" onClick={() => void share()}><Share2 size={15}/>{ar ? 'ادعُ شلتك' : 'Invite your squad'}</button>
        {deal.status === 'unlocked' && deal.members >= 3 && userId !== sellerId && <button className="primary" disabled={busy} onClick={() => void checkout()}>{ar ? 'اطلب بسعر المجموعة' : `Checkout · ${money(deal.discounted_price_piasters || Math.floor(pricePiasters * (100 - deal.discount_percent) / 100), locale)}`}</button>}
      </div></>}
    {message && <p className="muted" role="status">{message}</p>}
    {!userId && !deal && <Link className="muted" href="/account">{ar ? 'سجّل الدخول للمشاركة' : 'Sign in to join'}</Link>}
  </section>;
}
