'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, LoaderCircle, Repeat2 } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';

type RequestRow = { id: string; title: string; city: string; currency: 'EGP' | 'SAR'; expires_at: string };

export function MerchantTradeInCredits() {
  const ar = useLocale() === 'ar';
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const refresh = useCallback(async () => {
    const db = getSupabase();
    if (!db) return;
    const [requestsResult, creditsResult] = await Promise.all([
      db.from('buyer_requests').select('id,title,city,currency,expires_at').eq('status', 'open').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(40),
      db.from('trade_in_credits').select('request_id'),
    ]);
    const issued = new Set((creditsResult.data || []).map(row => String(row.request_id)));
    const open = ((requestsResult.data || []) as unknown as RequestRow[]).filter(row => /trade\s*in|استبدال|مبادلة/i.test(row.title) && !issued.has(row.id));
    setRequests(open);
  }, []);
  useEffect(() => { queueMicrotask(() => void refresh()); }, [refresh]);

  async function confirm(request: RequestRow) {
    const amount = Number(amounts[request.id]);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
      setMessage(ar ? 'أدخل قيمة رصيد صحيحة.' : 'Enter a valid credit amount.');
      return;
    }
    const db = getSupabase();
    if (!db) return;
    setBusy(request.id); setMessage('');
    try {
      const { data, error } = await db.rpc('issue_trade_in_credit_v1', { p_request: request.id, p_amount_piasters: Math.round(amount * 100) });
      if (error || !data) setMessage(error?.message || (ar ? 'تعذر تأكيد الرصيد.' : 'Could not confirm credit.'));
      else {
        setMessage(ar ? 'تم تأكيد رصيد الاستبدال. سيظهر للمشتري في صفحة الاستبدال.' : 'Trade-in credit confirmed. It is now available on the buyer’s swap page.');
        await refresh();
      }
    } catch { setMessage(ar ? 'تعذر تأكيد الرصيد.' : 'Could not confirm credit.'); }
    finally { setBusy(''); }
  }

  return <section className="merchant-card">
    <h2><Repeat2 size={19}/> {ar ? 'تأكيد أرصدة الاستبدال' : 'Confirm trade-in credits'}</h2>
    <p className="muted">{ar ? 'حدّد الرصيد بعد فحص الجهاز. لا يصدر الرصيد إلا من المتجر، ويُخصم من صافي مستحقاته عند استخدامه.' : 'Confirm a value after inspecting the device. The store issues the credit, which is deducted from its settlement when redeemed.'}</p>
    {!requests.length && <p className="muted">{ar ? 'لا توجد طلبات استبدال مفتوحة حالياً.' : 'No open trade-in requests right now.'}</p>}
    {requests.map(request => <article className="merchant-trade-in-request" key={request.id}>
      <div><strong>{request.title}</strong><small>{request.city} · {request.currency}</small></div>
      <label>{ar ? `رصيد مؤكد (${request.currency})` : `Confirmed credit (${request.currency})`}<input className="field" type="number" min="0.01" step="0.01" value={amounts[request.id] || ''} onChange={event => setAmounts(value => ({ ...value, [request.id]: event.target.value }))}/></label>
      <button className="secondary" type="button" disabled={busy === request.id || !amounts[request.id]} onClick={() => void confirm(request)}>{busy === request.id ? <LoaderCircle className="trade-in-spinner" size={16}/> : <Check size={16}/>} {ar ? 'تأكيد الرصيد' : 'Confirm credit'}</button>
    </article>)}
    {message && <p className="muted" role="status">{message}</p>}
  </section>;
}
