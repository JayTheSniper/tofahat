'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Flame } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';

type Streak = { streak?: number; checked_in_today?: boolean; already_claimed?: boolean };

export function DailyGavelStreak() {
  const ar = useLocale() === 'ar';
  const [sessionToken, setSessionToken] = useState('');
  const [state, setState] = useState<Streak | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const db = getSupabase();
    if (!db) return;
    let active = true;
    const load = async () => {
      const { data } = await db.auth.getSession();
      if (!active) return;
      const token = data.session?.access_token || '';
      setSessionToken(token);
      if (!token) return;
      const response = await fetch('/api/growth/streak', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      if (response.ok && active) setState(await response.json() as Streak);
    };
    void load();
    const { data: { subscription } } = db.auth.onAuthStateChange(() => { void load(); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  async function checkIn() {
    if (!sessionToken) return;
    setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/growth/streak', { method: 'POST', headers: { Authorization: `Bearer ${sessionToken}` } });
      const payload = await response.json() as Streak & { error?: string };
      if (!response.ok) throw new Error(payload.error || 'Check-in failed.');
      setState(payload);
      setMessage(payload.already_claimed
        ? (ar ? 'سجّلت دخولك اليوم بالفعل.' : 'Today’s check-in is already recorded.')
        : (ar ? 'تم تسجيل دخول اليوم.' : 'Today’s check-in is recorded.'));
    } catch {
      setMessage(ar ? 'تعذر تسجيل الدخول اليومي الآن.' : 'Daily check-in is unavailable right now.');
    } finally { setBusy(false); }
  }

  return <section className="panel daily-gavel-streak">
    <div><Flame size={19} aria-hidden="true"/><h2>{ar ? 'سلسلة الحضور اليومية' : 'Daily attendance streak'}</h2></div>
    {sessionToken
      ? <p>{ar ? 'سلسلتك الحالية' : 'Your current streak'} · <strong>{state?.streak ?? 0}</strong> {ar ? 'يوم' : 'days'}</p>
      : <p>{ar ? 'سجّل الدخول لمتابعة حضورك اليومي.' : 'Sign in to track your daily check-ins.'}</p>}
    {sessionToken
      ? <button className="secondary" disabled={busy || state?.checked_in_today} onClick={() => void checkIn()}>
          {busy ? (ar ? 'جارٍ التسجيل…' : 'Recording…') : state?.checked_in_today ? (ar ? 'تم تسجيل اليوم' : 'Checked in today') : (ar ? 'سجّل حضوري اليوم' : 'Check in today')}
        </button>
      : <Link className="secondary" href="/account">{ar ? 'تسجيل الدخول' : 'Sign in'}</Link>}
    <small className="muted">{ar ? 'السلسلة ميزة تفاعلية وليست رصيداً نقدياً أو ضماناً لمكافأة.' : 'Streaks are an engagement feature, not cash or a guaranteed reward.'}</small>
    {message && <p role="status">{message}</p>}
  </section>;
}
