'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Megaphone } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';

type OwnedListing = { id: string; title: string; currency: 'EGP' | 'SAR' };
export function MerchantBoostBudget({ merchantId }: { merchantId: string }) {
  const ar = useLocale() === 'ar';
  const [listings, setListings] = useState<OwnedListing[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [budget, setBudget] = useState(100);
  useEffect(() => {
    let active = true;
    async function load() {
      const db = getSupabase();
      if (!db) return;
      const { data: auth } = await db.auth.getUser();
      if (!auth.user) return;
      const { data } = await db.from('listings').select('id,title,currency').eq('owner_id', auth.user.id).eq('merchant_id', merchantId).eq('status', 'active').eq('is_sample', false).in('currency', ['EGP', 'SAR']).order('created_at', { ascending: false }).limit(50);
      if (!active) return;
      const rows = (data || []) as unknown as OwnedListing[];
      setListings(rows);
      setSelectedId(rows[0]?.id || '');
      if (rows[0]?.currency === 'SAR') setBudget(30);
    }
    void load();
    return () => { active = false; };
  }, [merchantId]);
  const selected = listings.find(item => item.id === selectedId);
  if (!selected) return <section className="merchant-card"><h2><Megaphone size={19}/> {ar ? 'ميزانية Boost اليومية' : 'Daily Boost budget'}</h2><p className="muted">{ar ? 'أضف إعلاناً فعلياً بالجنيه المصري أو الريال السعودي لبدء الترويج.' : 'Publish a live EGP or SAR listing to configure its promotion budget.'}</p></section>;
  const sar = selected.currency === 'SAR';
  const minimum = sar ? 15 : 50, maximum = sar ? 100 : 300, step = sar ? 5 : 10;
  return <section className="merchant-card merchant-boost-budget">
    <h2><Megaphone size={19}/> {ar ? 'ميزانية Boost اليومية · ٢٤ ساعة' : 'Daily Boost budget · 24 hours'}</h2>
    <p className="muted">{ar ? 'اختر ميزانية الحملة. سيُحصّل المبلغ المحدد مرة واحدة لترويج الإعلان لمدة ٢٤ ساعة.' : 'Choose a one-time campaign budget for a 24-hour listing promotion.'}</p>
    <label>{ar ? 'الإعلان' : 'Listing'}<select className="field" value={selected.id} onChange={event => { const value = listings.find(item => item.id === event.target.value); setSelectedId(event.target.value); setBudget(value?.currency === 'SAR' ? 30 : 100); }}>{listings.map(item => <option key={item.id} value={item.id}>{item.title} · {item.currency}</option>)}</select></label>
    <label>{ar ? 'الميزانية اليومية' : 'Daily budget'} · {budget} {selected.currency}<input className="field" type="range" min={minimum} max={maximum} step={step} value={budget} onChange={event => setBudget(Number(event.target.value))}/><span className="muted">{minimum} {selected.currency} – {maximum} {selected.currency}</span></label>
    <Link className="primary" href={`/billing?kind=boost&listingId=${encodeURIComponent(selected.id)}&currency=${selected.currency}&budget=${budget}`}>{ar ? 'متابعة للدفع' : 'Continue to payment'} · {budget} {selected.currency}</Link>
  </section>;
}
