'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Crown, Coffee, RefreshCw } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';

type Leader = { user_id: string; display_name: string | null; avatar_url: string | null; points: number; rank: number };
type Board = { neighborhood: string; mayor: null | { user_id: string; display_name: string | null; avatar_url: string | null; points: number; valid_until: string; coffee_voucher_code: string | null; voucher_redeemed: boolean }; leaders: Leader[] };
const areas = ['Madinaty', 'Maadi', 'Riyadh Olaya'];

export function NeighborhoodLeaderboard() {
  const ar = useLocale() === 'ar';
  const [area, setArea] = useState(areas[0]), [board, setBoard] = useState<Board | null>(null), [signedIn, setSignedIn] = useState(false), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    const db = getSupabase();
    if (!db) return;
    setBusy(true);
    try {
      const { data: { session } } = await db.auth.getSession(); setSignedIn(!!session);
      if (!session) { setBoard(null); return; }
      const { data, error } = await db.rpc('neighborhood_leaderboard_v1', { p_neighborhood: area });
      if (error || !data) throw new Error('leaderboard unavailable');
      setBoard(data as Board); setMessage('');
    } catch { setMessage(ar ? 'تعذر تحديث ترتيب الحي.' : 'Could not refresh the neighborhood leaderboard.'); }
    finally { setBusy(false); }
  }, [area, ar]);
  useEffect(() => { queueMicrotask(() => void refresh()); }, [refresh]);
  return <section className="panel neighborhood-leaderboard">
    <div className="section-heading"><div><p className="eyebrow"><Crown size={16}/>{ar ? 'عمدة الحي · ٧ أيام' : 'Neighborhood mayor · 7 days'}</p><h2>{ar ? 'صفقات محلية، قهوة مجانية' : 'Local deals, coffee reward'}</h2></div>
      <select className="field" aria-label={ar ? 'اختر الحي' : 'Choose neighborhood'} value={area} onChange={event => setArea(event.target.value)}>{areas.map(value => <option key={value} value={value}>{value}</option>)}</select>
    </div>
    {!signedIn && <p className="muted">{ar ? 'سجّل الدخول لعرض المتصدرين.' : 'Sign in to see the leaderboard.'} <Link href="/account">{ar ? 'دخول' : 'Sign in'}</Link></p>}
    {board?.mayor && <div className="mayor-card"><Crown size={20}/><div><strong>{ar ? `عمدة ${board.neighborhood} 👑` : `Mayor of ${board.neighborhood} 👑`}</strong><p>{board.mayor.display_name || (ar ? 'عضو فوموديل' : 'FomoDeal member')} · {board.mayor.points} {ar ? 'نقطة' : 'points'}</p></div>
      <span className="mayor-coffee"><Coffee size={16}/>{board.mayor.user_id && board.mayor.coffee_voucher_code ? (board.mayor.voucher_redeemed ? (ar ? 'تم استخدام القهوة' : 'Coffee claimed') : (ar ? 'قسيمة قهوة جاهزة' : 'Coffee voucher ready')) : (ar ? 'قسيمة قهوة يومية' : 'Daily coffee voucher')}</span>
    </div>}
    {!!board?.leaders.length && <ol className="mayor-ranks">{board.leaders.slice(0, 3).map(leader => <li key={leader.user_id}><span>#{leader.rank} {leader.display_name || (ar ? 'عضو فوموديل' : 'FomoDeal member')}</span><strong>{leader.points}</strong></li>)}</ol>}
    {board && !board.leaders.length && <p className="muted">{ar ? 'ابدأ بتسجيل زيارة أو إتمام صفقة لتظهر في الترتيب.' : 'Complete a check-in or deal to join the ranking.'}</p>}
    {message && <p className="muted" role="status">{message}</p>}
    <button className="secondary" disabled={busy} onClick={() => void refresh()}><RefreshCw size={15}/>{ar ? 'تحديث الترتيب' : 'Refresh ranking'}</button>
  </section>;
}
