'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SocialSignIn } from './social-sign-in';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { words, type Listing } from '@/lib/market';
import { commerceEnabled } from '@/lib/features';
import { recordCompletedOrder } from '@/lib/user-memory';

type QuoteData = { total_piasters: number; discount_piasters?: number; protection_piasters?: number; trade_in_credit_piasters?: number };
type QuoteState = { key: string; data: QuoteData };
function formatMoney(value: number, currency: string, locale: 'ar' | 'en') {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 2 }).format(value / 100);
}

export function ActionDialog({ item, action, close, tradeInCreditId = '' }: { item: Listing; action: 'offer' | 'buy'; close: () => void; tradeInCreditId?: string }) {
  const locale = useLocale(), w = words[locale], currency = item.currency || 'EGP';
  const [amount, setAmount] = useState('');
  const [promo, setPromo] = useState('');
  const [care, setCare] = useState(false);
  const [protection, setProtection] = useState(currency === 'EGP' || currency === 'SAR');
  const creditId = tradeInCreditId;
  const [requestId] = useState(() => crypto.randomUUID());
  const [finished, setFinished] = useState(false);
  const [quote, setQuote] = useState<QuoteState | null>(null);
  const [quoteFailedKey, setQuoteFailedKey] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [signed, setSigned] = useState(false);
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const quoteKey = `${promo.trim().toUpperCase()}|${care}|${protection}|${creditId}`;
  const currentQuote = quote?.key === quoteKey ? quote.data : null;
  const protectionPiasters = currency === 'SAR' ? 1200 : currency === 'EGP' ? 3500 : 0;

  useEffect(() => {
    ref.current?.showModal();
    const db = getSupabase();
    if (db) void db.auth.getUser().then(({ data }) => setSigned(!!data.user));
  }, [tradeInCreditId]);

  async function signIn(verify: boolean) {
    if (!commerceEnabled) { setMessage(w.unavailable); return; }
    const db = getSupabase();
    if (!db) { setMessage(w.unavailable); return; }
    setBusy(true);
    try {
      const result = verify ? await db.auth.verifyOtp({ email, token: code, type: 'email' }) : await db.auth.signInWithOtp({ email });
      if (result.error) setMessage(w.error);
      else if (verify) { setSigned(true); setMessage(''); }
      else { setSent(true); setMessage(w.sent); }
    } finally { setBusy(false); }
  }

  const requestQuote = useCallback(async () => {
    const db = getSupabase();
    if (!db) return { data: null, error: true };
    const result = await db.rpc('quote_checkout_v5', {
      p_listing_id: item.id, p_code: promo.trim(), p_care_kit: care,
      p_protection: protection, p_trade_in_credit_id: creditId || null,
    });
    return { data: result.data as QuoteData | null, error: !!result.error };
  }, [item.id, promo, care, protection, creditId]);

  useEffect(() => {
    if (!signed || action !== 'buy') return;
    let active = true;
    void requestQuote().then(result => {
      if (!active) return;
      if (result.data && !result.error) { setQuote({ key: quoteKey, data: result.data }); setQuoteFailedKey(''); }
      else if (promo.trim() || creditId) { setQuote(null); setQuoteFailedKey(quoteKey); }
    }).catch(() => { if (active) { setQuote(null); setQuoteFailedKey(quoteKey); } });
    return () => { active = false; };
  }, [signed, action, requestQuote, promo, creditId, quoteKey]);

  async function checkPromo() {
    setBusy(true);
    try {
      const result = await requestQuote();
      if (result.error || !result.data) { setQuote(null); setQuoteFailedKey(quoteKey); setMessage(w.promoUnavailable); }
      else { setQuote({ key: quoteKey, data: result.data }); setQuoteFailedKey(''); setMessage(''); }
    } finally { setBusy(false); }
  }

  async function submit() {
    if (!commerceEnabled) { setMessage(w.unavailable); return; }
    const db = getSupabase();
    if (!db) { setMessage(w.unavailable); return; }
    if (action === 'offer' && promo.trim()) { setMessage(w.promoUnavailable); return; }
    const { data: { user } } = await db.auth.getUser();
    if (!user) { setSigned(false); setMessage(w.signInRequired); return; }
    const value = Number(amount);
    if (action === 'offer' && (!Number.isFinite(value) || value <= 0 || value > 1000000000)) { setMessage(w.invalid); return; }
    setBusy(true);
    try {
      const result = action === 'buy'
        ? await db.rpc('checkout_v5', { p_listing_id: item.id, p_request_id: requestId, p_code: promo.trim(), p_care_kit: care, p_protection: protection, p_trade_in_credit_id: creditId || null })
        : await db.from('offers').insert({ listing_id: item.id, buyer_id: user.id, amount_piasters: Math.round(value * 100), message: '', status: 'pending' });
      setMessage(result.error ? w.error : action === 'buy' ? w.order : w.offered);
      if (!result.error) {
        setFinished(true);
        if (action === 'buy') {
          const orderId = typeof result.data === 'string' ? result.data : requestId;
          recordCompletedOrder(orderId);
          try { sessionStorage.removeItem('mosta-trade-in-credit'); } catch {}
        }
      }
    } finally { setBusy(false); }
  }

  const total = currentQuote?.total_piasters ?? item.price_piasters + 50000 + (care ? 64900 : 0) + (protection ? protectionPiasters : 0);
  return <dialog ref={ref} className="dialog" onCancel={close} style={{ position: 'fixed', inset: 0, margin: 'auto', border: 'none', color: '#101411' }}>
    <div className="header"><h2>{action === 'offer' ? w.offer : w.buy}</h2><button className="pill" onClick={close}>{w.close}</button></div>
    <p dir="auto">{item.title} · {formatMoney(item.price_piasters, currency, locale)}</p>
    {item.is_sample ? <p className="muted">{w.catalogOnly}</p> : !commerceEnabled ? <p className="muted">{w.unavailable}</p> : !signed ?
      <><SocialSignIn /><input className="field" type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder={w.email} aria-label={w.email} />
      {sent && <input className="field" value={code} onChange={event => setCode(event.target.value)} placeholder={w.code} aria-label={w.code} />}
      <button className="primary" disabled={busy || !email || (sent && !code)} onClick={() => void signIn(sent)}>{sent ? w.verify : w.send}</button></> :
      <>{action === 'offer' && <input className="field" type="number" min="1" step=".01" value={amount} onChange={event => setAmount(event.target.value)} placeholder={w.amount} aria-label={w.amount} />}
      {action === 'buy' && <label><input type="checkbox" checked={care} onChange={event => setCare(event.target.checked)} /> {w.care}</label>}
      {action === 'buy' && protectionPiasters > 0 && <label className="checkout-protection-option"><input type="checkbox" checked={protection} onChange={event => setProtection(event.target.checked)} /> <span><strong>حماية المشتري وفحص الاستلام (4-Digit OTP) + ضمان رقمي 🛡️</strong><small>{formatMoney(protectionPiasters, currency, locale)}</small></span></label>}
      {action === 'buy' && !!creditId && <p className="checkout-credit-note">{locale === 'ar' ? 'سيُتحقق من رصيد الاستبدال ويُخصم تلقائياً عند تأكيد الطلب.' : 'Trade-in credit will be validated and deducted when the order is created.'}</p>}
      {action === 'buy' && !!(creditId || promo.trim()) && quoteFailedKey === quoteKey && <p className="muted" role="status">{creditId ? (locale === 'ar' ? 'رصيد الاستبدال غير صالح لهذا المتجر أو العملة.' : 'This trade-in credit is not valid for this store or currency.') : w.promoUnavailable}</p>}
      {action === 'buy' && <input className="field" value={promo} onChange={event => setPromo(event.target.value.toUpperCase())} placeholder={w.promo} aria-label={w.promo} />}
      {action === 'buy' && promo.trim() && <button className="secondary" disabled={busy} onClick={() => void checkPromo()}>{locale === 'ar' ? 'التحقق من الرمز' : 'Check code'}</button>}
      {action === 'buy' && <div className="checkout-dialog-total">{currentQuote?.trade_in_credit_piasters ? <p>{locale === 'ar' ? 'رصيد الاستبدال' : 'Trade-in credit'} <strong>−{formatMoney(currentQuote.trade_in_credit_piasters, currency, locale)}</strong></p> : null}{protection && <p>{locale === 'ar' ? 'حماية المشتري' : 'Buyer protection'} <strong>{formatMoney(protectionPiasters, currency, locale)}</strong></p>}<p className="price">{locale === 'ar' ? 'الإجمالي' : 'Total'} · {formatMoney(total, currency, locale)}</p></div>}
      {action === 'buy' && <p className="muted">FOMO50 · FREECHECK · KIT99</p>}
      <p className="muted">{w.inspectionFee} · {w.care}</p>
      <button className="primary" disabled={busy || finished || (action === 'buy' && (!!promo.trim() || !!creditId) && !currentQuote)} onClick={() => void submit()}>{w.submit}</button></>}
    {message && <p role="status">{message}</p>}
  </dialog>;
}
