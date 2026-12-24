'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, LoaderCircle, Repeat2, ShieldCheck, X } from 'lucide-react';
import { useLocale } from './site';
import { OffersPanel } from './offers-panel';
import type { Appraisal } from '@/lib/appraisal';
import { getSupabase } from '@/lib/supabase';

type Photo = { file: File; preview: string; appraisal?: Appraisal; error?: string };
type TradeCredit = { id: string; merchant_id: string; amount_piasters: number; currency: 'EGP' | 'SAR'; listings: Array<{ id: string; title: string; price_piasters: number }> };
function money(value: number | null, currency: 'EGP' | 'SAR', ar: boolean) {
  return value === null ? (ar ? 'غير متاح' : 'Unavailable') : new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);
}

export function TradeInAppraisal() {
  const ar = useLocale() === 'ar';
  const input = useRef<HTMLInputElement>(null);
  const previews = useRef<string[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [credits, setCredits] = useState<TradeCredit[]>([]);
  const ready = photos.some(photo => photo.appraisal);
  const draft = useMemo(() => {
    const valuations = photos.flatMap(photo => photo.appraisal ? [`${photo.appraisal.title} · ${ar ? 'حالة' : 'grade'} ${photo.appraisal.grade} · ${money(photo.appraisal.priceEgp, 'EGP', ar)} / ${money(photo.appraisal.priceSar, 'SAR', ar)}${photo.appraisal.source === 'illustrative' ? (ar ? ' · مرجع توضيحي' : ' · illustrative reference') : ''}`] : []);
    return valuations.length ? `${ar ? 'أرغب في استبدال جهازي وشراء جهاز آخر. تقييم الصور:' : 'I want to trade in my device and buy another. Photo appraisal:'} ${valuations.join(' | ')}. ${ar ? 'يرجى إرسال عرض الاستبدال وشروط الفحص.' : 'Please send a trade-in offer and inspection terms.'}` : (ar ? 'أرغب في استبدال جهازي وشراء جهاز آخر. سأوضح نوع جهازي والبديل الذي أبحث عنه.' : 'I want to trade in my device and buy another. I will describe my device and the replacement I want.');
  }, [ar, photos]);
  useEffect(() => () => previews.current.forEach(url => URL.revokeObjectURL(url)), []);
  useEffect(() => {
    let active = true;
    async function loadCredits() {
      const db = getSupabase();
      if (!db) return;
      const { data: auth } = await db.auth.getSession();
      if (!auth.session) return;
      const { data } = await db.from('trade_in_credits').select('id,merchant_id,amount_piasters,currency').eq('status', 'available').order('created_at', { ascending: false }).limit(20);
      const rows = (data || []) as unknown as Array<{ id: string; merchant_id: string; amount_piasters: number; currency: 'EGP' | 'SAR' }>;
      const options = await Promise.all(rows.map(async credit => {
        const result = await db.from('listings').select('id,title,price_piasters').eq('merchant_id', credit.merchant_id).eq('currency', credit.currency).eq('status', 'active').eq('is_sample', false).order('created_at', { ascending: false }).limit(8);
        return { ...credit, listings: (result.data || []) as unknown as TradeCredit['listings'] };
      }));
      if (active) setCredits(options.filter(credit => credit.listings.length));
    }
    void loadCredits();
    return () => { active = false; };
  }, []);
  function addFiles(files: FileList | null) {
    if (!files) return;
    const candidates = Array.from(files);
    if (photos.length + candidates.length > 3) { setNotice(ar ? 'يمكنك إضافة ثلاث صور كحد أقصى.' : 'Add up to three photos.'); return; }
    const valid = candidates.filter(file => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 4 * 1024 * 1024);
    if (valid.length !== candidates.length) setNotice(ar ? 'استخدم صور JPEG أو PNG أو WebP حتى ٤ ميجابايت للصورة.' : 'Use JPEG, PNG, or WebP photos up to 4 MB each.');
    const next = valid.map(file => { const preview = URL.createObjectURL(file); previews.current.push(preview); return { file, preview }; });
    setPhotos(current => [...current, ...next]);
  }
  async function appraise() {
    if (!photos.length || busy) return;
    setBusy(true); setNotice('');
    const results = await Promise.all(photos.map(async photo => {
      const body = new FormData(); body.set('image', photo.file); body.set('hint', hint); body.set('locale', ar ? 'ar' : 'en');
      try {
        const response = await fetch('/api/agent/valuate', { method: 'POST', body, signal: AbortSignal.timeout(20_000) });
        const data = await response.json() as { appraisal?: Appraisal; error?: string };
        return response.ok && data.appraisal ? { ...photo, appraisal: data.appraisal } : { ...photo, error: data.error || (ar ? 'تعذر تقييم الصورة.' : 'Could not appraise this photo.') };
      } catch { return { ...photo, error: ar ? 'تعذر الاتصال بخدمة التقييم.' : 'Could not reach the appraisal service.' }; }
    }));
    setPhotos(results); setBusy(false);
    setNotice(results.some(photo => photo.appraisal?.source === 'illustrative') ? (ar ? 'بعض النتائج مراجع سعرية توضيحية وليست عرض شراء.' : 'Some results are illustrative price references, not purchase offers.') : (ar ? 'اكتمل تقييم الصور. راجع النتيجة قبل إرسال طلب الاستبدال.' : 'Photo appraisals are ready. Review them before sending an exchange request.'));
  }
  function remove(index: number) {
    setPhotos(current => { const removed = current[index]; if (removed) { URL.revokeObjectURL(removed.preview); previews.current = previews.current.filter(url => url !== removed.preview); } return current.filter((_, position) => position !== index); });
  }
  return <main className="trade-in-page" dir={ar ? 'rtl' : 'ltr'}>
    <header className="trade-in-hero"><div><span className="trade-in-kicker"><Repeat2 size={16}/>{ar ? 'مبادلة واستبدال' : 'TRADE IN'}</span><h1>{ar ? 'صوّر جهازك، واعرف قيمته قبل الاستبدال.' : 'Photograph your device and review its value before trading in.'}</h1><p>{ar ? 'أضف من صورة إلى ثلاث صور واضحة. سبوبة تراجع الموديل والحالة الظاهرة، ثم تساعدك في طلب عروض استبدال من المتاجر.' : 'Add one to three clear photos. SBOBA reviews the visible model and condition, then helps you request trade-in offers from stores.'}</p></div><span className="trade-in-hero-icon"><Camera size={30}/></span></header>
    <section className="trade-in-panel"><div className="trade-in-panel-heading"><div><h2>{ar ? 'صور الجهاز' : 'Device photos'}</h2><p>{ar ? 'صوّر الواجهة والخلفية وأي تلف ظاهر.' : 'Photograph the front, back, and any visible wear.'}</p></div><span>{photos.length}/3</span></div>
      <label className="trade-in-hint">{ar ? 'الموديل إن كنت تعرفه' : 'Model, if known'}<input className="field" value={hint} onChange={event => setHint(event.target.value)} maxLength={80} placeholder={ar ? 'مثال: iPhone 14 Pro 256GB' : 'Example: iPhone 14 Pro 256GB'} /></label>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" multiple hidden onChange={event => { addFiles(event.currentTarget.files); event.currentTarget.value = ''; }} />
      <div className="trade-in-photos">{photos.map((photo, index) => <article className="trade-in-photo" key={photo.preview}><Image src={photo.preview} alt={ar ? `صورة الجهاز ${index + 1}` : `Device photo ${index + 1}`} fill unoptimized sizes="(max-width: 600px) 30vw, 180px"/><button type="button" onClick={() => remove(index)} aria-label={ar ? 'حذف الصورة' : 'Remove photo'}><X size={15}/></button>{photo.appraisal&&<span><Check size={14}/>{photo.appraisal.grade}</span>}</article>)}{photos.length < 3 && <button type="button" className="trade-in-add" onClick={() => input.current?.click()}><Camera size={22}/><strong>{ar ? 'أضف صورة' : 'Add photo'}</strong><small>{ar ? 'JPEG · PNG · WebP' : 'JPEG · PNG · WebP'}</small></button>}</div>
      <button type="button" className="primary trade-in-appraise" disabled={!photos.length || busy} onClick={() => void appraise()}>{busy ? <><LoaderCircle className="trade-in-spinner" size={17}/>{ar ? 'جار تحليل الصور…' : 'Reviewing photos…'}</> : <><Camera size={17}/>{ar ? 'قيّم الصور' : 'Review photos'}</>}</button>
      {notice && <p className="trade-in-notice" role="status">{notice}</p>}
      {!!photos.filter(photo => photo.appraisal).length && <div className="trade-in-results">{photos.map((photo, index) => photo.appraisal ? <article key={photo.preview}><div><strong>{photo.appraisal.title}</strong><small>{ar ? 'الحالة الظاهرة' : 'Visible condition'} · {photo.appraisal.grade} · {photo.appraisal.notes}</small></div><div><bdi>{money(photo.appraisal.priceEgp, 'EGP', ar)}</bdi><bdi>{money(photo.appraisal.priceSar, 'SAR', ar)}</bdi></div><small>{photo.appraisal.source === 'gemini' ? (ar ? 'تحليل صورة بالذكاء الاصطناعي · تقدير' : 'AI photo analysis · estimate') : (ar ? 'مرجع توضيحي' : 'Illustrative reference')}</small></article> : photo.error ? <p key={index} className="muted">{photo.error}</p> : null)}</div>}
      <p className="trade-in-accuracy"><ShieldCheck size={17}/>{ar ? 'التقييم يقدّر الموديل والحالة الظاهرة فقط. القيمة النهائية وشروط الاستبدال يحددها المتجر بعد فحص الجهاز.' : 'The appraisal estimates the model and visible condition only. The store confirms final value and trade-in terms after inspecting the device.'}</p>
    </section>
    {ready && <section className="trade-in-next"><Check size={19}/><div><strong>{ar ? 'استخدم التقييم عند طلب عروض الاستبدال' : 'Use the appraisal when requesting trade-in offers'}</strong><p>{ar ? 'ستظهر النتيجة ضمن وصف طلبك، ويمكن للمتاجر الرد بعرض وشروط فحصها.' : 'The appraisal is included in your request so stores can reply with an offer and inspection terms.'}</p></div><Link className="secondary" href="/offers">{ar ? 'افتح عروض المتاجر' : 'View store offers'}</Link></section>}
    {credits.length > 0 && <section className="trade-in-panel"><div className="trade-in-panel-heading"><div><h2>{ar ? 'رصيد استبدال مؤكد' : 'Confirmed trade-in credit'}</h2><p>{ar ? 'اختر منتجاً من المتجر الذي أكد الرصيد؛ سيُخصم الرصيد عند إتمام الطلب.' : 'Choose an item from the issuing store. The credit is deducted at checkout.'}</p></div></div>{credits.map(credit => <article className="trade-in-next" key={credit.id}><ShieldCheck size={19}/><div><strong>{money(credit.amount_piasters / 100, credit.currency, ar)} · {ar ? 'متاح' : 'Available'}</strong><p>{ar ? 'الرصيد مؤكد من المتجر ويُستخدم مرة واحدة.' : 'Store-confirmed credit; available for one checkout.'}</p><div className="trade-in-credit-listings">{credit.listings.map(item => <Link key={item.id} className="secondary" href={`/checkout?item=${encodeURIComponent(item.id)}&tradeInCreditId=${encodeURIComponent(credit.id)}`} onClick={() => { try { sessionStorage.setItem('mosta-trade-in-credit', credit.id); } catch {} }}>{item.title} · {money(item.price_piasters / 100, credit.currency, ar)} · {ar ? 'استخدم الرصيد' : 'Apply credit'}</Link>)}</div></div></article>)}</section>}
    <section className="trade-in-requests"><h2>{ar ? 'اطلب عرضاً من المتاجر' : 'Request offers from stores'}</h2><p className="muted">{ar ? 'اكتب الجهاز البديل والمدينة والميزانية الإجمالية في محادثة سبوبة.' : 'Tell SBOBA which replacement you want, your city, and your total budget.'}</p><OffersPanel key={draft} exchange initialDraft={draft}/></section>
  </main>;
}
