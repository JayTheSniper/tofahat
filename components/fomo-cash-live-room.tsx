'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Activity, Gift, MessageCircle, ShieldCheck, Users, X } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';

type LiveOffer = { id: string; listing_id: string; title: string; bidder_count?: number; seller_name?: string; image_url?: string | null; video_url?: string | null; ends_at?: string };
type RoomMessage = { id: string; sender_id: string; body: string; created_at: string };
type Giveaway = { id: string; listing_id: string; seller_id: string; title: string; prize: string; ends_at: string; status: string; winner_id: string | null };

export function FomoCashLiveRoom() {
  const ar = useLocale() === 'ar';
  const [room, setRoom] = useState<LiveOffer | null>(null);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [viewerCount, setViewerCount] = useState<number | null>(null);
  const [giveaway, setGiveaway] = useState<Giveaway | null>(null);
  const [entryCount, setEntryCount] = useState(0);
  const [entered, setEntered] = useState(false);
  const [notice, setNotice] = useState('');
  const [protectionOpen, setProtectionOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const roomId = useRef<string | null>(null);

  const refreshRoom = useCallback(async () => {
    try {
      const response = await fetch('/api/agent/live-auctions', { cache: 'no-store' });
      if (!response.ok) return;
      const data = await response.json() as { auctions?: LiveOffer[] };
      const next = (data.auctions || [])[0] || null;
      if (roomId.current !== next?.listing_id) {
        roomId.current = next?.listing_id || null;
        setMessages([]);
        setViewerCount(null);
      }
      setRoom(current => current?.listing_id === next?.listing_id ? { ...current, ...next } : next);
    } catch {}
  }, []);

  const refreshGiveaway = useCallback(async () => {
    const db = getSupabase(); if (!db) return;
    const { data } = await db.from('live_cash_giveaways').select('id,listing_id,seller_id,title,prize,ends_at,status,winner_id')
      .eq('status', 'live').gt('ends_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(1).maybeSingle();
    const next = data as Giveaway | null;
    setGiveaway(next);
    if (next) {
      const { data: count } = await db.rpc('live_cash_giveaway_count_v1', { p_giveaway: next.id });
      setEntryCount(Number(count || 0));
      const { data: userData } = await db.auth.getUser();
      if (userData.user) {
        const { data: entry } = await db.from('live_cash_giveaway_entries').select('giveaway_id').eq('giveaway_id', next.id).eq('user_id', userData.user.id).maybeSingle();
        setEntered(!!entry);
      } else setEntered(false);
    }
  }, []);

  useEffect(() => {
    const start = window.setTimeout(() => { void refreshRoom(); void refreshGiveaway(); }, 0);
    const timer = window.setInterval(() => { if (!document.hidden) { void refreshRoom(); void refreshGiveaway(); } }, 15_000);
    return () => { window.clearTimeout(start); window.clearInterval(timer); };
  }, [refreshGiveaway, refreshRoom]);

  useEffect(() => {
    if (!room) return;
    const db = getSupabase(); if (!db) return;
    let active = true;
    const load = async () => {
      const { data } = await db.from('live_room_messages').select('id,sender_id,body,created_at').eq('listing_id', room.listing_id).order('created_at', { ascending: false }).limit(35);
      if (active && data) setMessages((data as RoomMessage[]).reverse());
      const { data: sessionData } = await db.auth.getSession();
      if (sessionData.session) {
        const { data: count } = await db.rpc('live_room_touch_v1', { p_listing: room.listing_id });
        if (active && Number.isFinite(Number(count))) setViewerCount(Number(count));
      }
    };
    void load();
    const channel = db.channel('fomo-cash-room-' + room.listing_id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'live_room_messages', filter: 'listing_id=eq.' + room.listing_id }, payload => {
      const row = payload.new as RoomMessage;
      setMessages(current => [...current.filter(message => message.id !== row.id), row].slice(-35));
    }).subscribe();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 30_000);
    return () => { active = false; window.clearInterval(timer); void db.removeChannel(channel); };
  }, [room]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!room || !body || busy) return;
    const db = getSupabase(); if (!db) return;
    const { data: session } = await db.auth.getSession();
    if (!session.session) { setNotice(ar ? 'سجّل الدخول للمشاركة في المحادثة.' : 'Sign in to join the conversation.'); return; }
    setBusy(true); setNotice('');
    const { error } = await db.rpc('live_room_send_v1', { p_listing: room.listing_id, p_body: body });
    if (error) setNotice(ar ? 'تعذر إرسال الرسالة. انتظر لحظة وحاول مرة أخرى.' : 'Message could not be sent. Wait a moment and try again.');
    else setDraft('');
    setBusy(false);
  }

  async function enterGiveaway() {
    if (!giveaway) return;
    const db = getSupabase(); if (!db) return;
    setBusy(true); setNotice('');
    const { data: session } = await db.auth.getSession();
    if (!session.session) { setNotice(ar ? 'سجّل الدخول للمشاركة في السحب.' : 'Sign in to enter the giveaway.'); setBusy(false); return; }
    const { data, error } = await db.rpc('enter_live_cash_giveaway_v1', { p_giveaway: giveaway.id });
    if (error) setNotice(ar ? 'انتهى وقت السحب أو تعذر تسجيل مشاركتك.' : 'The giveaway has ended or your entry could not be saved.');
    else { setEntered(true); setEntryCount(Number(data || entryCount)); setNotice(ar ? 'تم تسجيل مشاركتك مرة واحدة.' : 'Your entry has been recorded.'); }
    setBusy(false);
  }

  return <section className="cash-live-room" dir={ar ? 'rtl' : 'ltr'} aria-label={ar ? 'السوق الحي' : 'Live market'}>
    <header className="cash-live-heading"><div><span className="cash-live-label"><Activity size={16}/>{ar ? 'السوق الحي ⚡' : 'LIVE MARKET ⚡'}</span><h2>{ar ? 'فومو كاش' : 'Fomo Cash'}</h2><p>{ar ? 'عروض السوق النشطة، المحادثة، والسحوبات التي أطلقها المتجر.' : 'Active market offers, room chat, and giveaways launched by the store.'}</p></div><button className="cash-protection-button" type="button" onClick={() => setProtectionOpen(true)}><ShieldCheck size={17}/>{ar ? 'حماية المشتري' : 'Buyer protection'}</button></header>
    {room ? <article className="cash-live-event"><div className="cash-live-event-main"><div className="cash-live-pulse"><span/><strong>{ar ? 'عرض سوق نشط' : 'Active market offer'}</strong></div><Link href={'/listing/' + encodeURIComponent(room.listing_id)}>{room.title}</Link><small>{room.seller_name || (ar ? 'متجر فوموديل' : 'FomoDeal store')}</small><div className="cash-live-metrics">{viewerCount !== null && <span><Users size={15}/>{viewerCount} {ar ? 'متصل مسجّل' : 'signed-in viewers'}</span>}<span><Activity size={15}/>{Number(room.bidder_count || 0)} {ar ? 'مشارك' : 'participants'}</span></div></div>{room.image_url && <Link className="cash-live-image" href={'/listing/' + encodeURIComponent(room.listing_id)}><Image src={room.image_url} alt="" fill unoptimized sizes="190px" /></Link>}</article> : <div className="cash-no-live"><Activity size={18}/><span>{ar ? 'لا يوجد عرض سوق نشط الآن. ستظهر هنا العروض الحية الفعلية عند بدء المتجر.' : 'No active market offer right now. Real live offers appear here when a store starts one.'}</span></div>}
    <div className="cash-live-lower"><section className="cash-room-chat"><div className="cash-room-subhead"><h3><MessageCircle size={17}/>{ar ? 'محادثة العرض' : 'Offer chat'}</h3><span>{room ? (ar ? 'رسائل حقيقية' : 'Live messages') : (ar ? 'بانتظار عرض نشط' : 'Waiting for an active offer')}</span></div>{room ? <><div className="cash-chat-messages" aria-live="polite">{messages.length ? messages.map(message => <p key={message.id}><small>{ar ? 'مشارك' : 'Guest'} {message.sender_id.slice(0, 5)}</small><span>{message.body}</span></p>) : <p className="cash-chat-empty">{ar ? 'ابدأ المحادثة بسؤال المتجر عن المنتج.' : 'Ask the store a question to start the conversation.'}</p>}</div><form onSubmit={event => void sendMessage(event)}><input value={draft} onChange={event => setDraft(event.target.value)} maxLength={240} placeholder={ar ? 'اسأل عن المنتج أو التوصيل…' : 'Ask about the item or delivery…'} aria-label={ar ? 'رسالة للمحادثة' : 'Chat message'} /><button className="primary" disabled={busy || !draft.trim()}>{ar ? 'إرسال' : 'Send'}</button></form></> : <Link className="secondary" href="/market">{ar ? 'تصفح السوق' : 'Browse market'}</Link>}</section>
      <section className="cash-giveaway-card"><div className="cash-room-subhead"><h3><Gift size={17}/>{ar ? 'سحب فومو كاش' : 'Fomo Cash giveaway'}</h3>{giveaway && <span><Users size={14}/>{entryCount}</span>}</div>{giveaway ? <><strong>{giveaway.title}</strong><p>{giveaway.prize}</p><small>{ar ? 'ينتهي' : 'Ends'} · {new Date(giveaway.ends_at).toLocaleTimeString(ar ? 'ar-EG' : 'en-US', { hour: 'numeric', minute: '2-digit' })}</small><button className="primary" type="button" disabled={busy || entered} onClick={() => void enterGiveaway()}>{entered ? (ar ? 'تم تسجيل مشاركتك ✓' : 'Entry recorded ✓') : (ar ? 'شارك في السحب' : 'Enter giveaway')}</button></> : <p className="cash-giveaway-empty">{ar ? 'لا يوجد سحب مفتوح الآن. ستظهر هنا السحوبات التي يطلقها التجار.' : 'No open giveaway right now. Seller-run giveaways appear here.'}</p>}</section></div>
    {notice && <p className="cash-room-notice" role="status">{notice}</p>}
    {protectionOpen && <div className="cash-protection-backdrop" role="presentation" onClick={event => { if (event.target === event.currentTarget) setProtectionOpen(false); }}><section className="cash-protection-dialog" role="dialog" aria-modal="true" aria-labelledby="cash-protection-title"><button type="button" className="cash-protection-close" onClick={() => setProtectionOpen(false)} aria-label={ar ? 'إغلاق' : 'Close'}><X size={20}/></button><ShieldCheck size={34}/><h2 id="cash-protection-title">{ar ? 'حماية المشتري من فوموديل' : 'FomoDeal buyer protection'}</h2><p>{ar ? 'تُتابع الطلبات عبر فوموديل. إذا وصل المنتج تالفاً أو مفقوداً أو مختلفاً عن وصفه، ابدأ طلب مساعدة من صفحة الطلبات وأرفق التفاصيل.' : 'Orders are tracked through FomoDeal. If an item arrives damaged, missing, or unlike its description, request help from your order page and include the details.'}</p><Link className="primary" href="/wallet" onClick={() => setProtectionOpen(false)}>{ar ? 'عرض الطلبات' : 'View orders'}</Link><Link href="/refund-policy" onClick={() => setProtectionOpen(false)}>{ar ? 'سياسة الاسترجاع' : 'Refund policy'}</Link></section></div>}
  </section>;
}
