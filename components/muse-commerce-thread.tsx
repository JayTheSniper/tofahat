'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { BellRing, Camera, Check, Mic, Pause, Play, Send } from 'lucide-react';
import { useLocale } from './site';
import { MostaMascot } from './mosta-mascot';
import { detectMostaRegion, speakMosta, welcomeBackMessage, type MostaPersona, type MostaRegion } from '@/lib/mosta-voice';
import { DopamineRewardCard } from './dopamine-reward-card';
import { readUserMemory, registerVisit, rememberInterest, saveUserMemory, type UserMemory } from '@/lib/user-memory';
import { externalPriceBenchmarkStatus } from '@/lib/mosta-agent-tools';
import { ShareButton } from './share-button';

export type MuseOfferCard = {
  id: string;
  title: string;
  seller: string;
  pricePiasters: number;
  currency: string;
  videoUrl: string;
  durationSeconds?: number | null;
  sellerKey?: string;
  distanceMeters?: number;
  rating?: number;
  verified?: boolean;
};

type RequestDetails = { title: string; city: string; budget: number; currency: 'EGP' | 'SAR' };
type SpeechRecognitionLike = { lang: string; interimResults: boolean; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start: () => void; abort: () => void };
type SpeechWindow = Window & { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
type Props = {
  mode: 'home' | 'offers';
  initialDraft?: string;
  offers?: MuseOfferCard[];
  searching?: boolean;
  onCreateRequest?: (details: RequestDetails) => Promise<boolean>;
  onConfirmOffer?: (id: string) => Promise<boolean>;
};

export function MuseCommerceThread({ mode, initialDraft, offers = [], searching = false, onCreateRequest, onConfirmOffer }: Props) {
  const ar = useLocale() === 'ar';
  const router = useRouter();
  const [draft, setDraft] = useState(initialDraft || '');
  const [messages, setMessages] = useState<string[]>([]);
  const [step, setStep] = useState<'item' | 'city' | 'budget' | 'done'>('item');
  const [details, setDetails] = useState<Partial<RequestDetails>>({ currency: 'EGP' });
  const [sending, setSending] = useState(false);
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [memory, setMemory] = useState<UserMemory>(() => typeof window === 'undefined' ? { browsingInterests: [], orderHistory: [] } : readUserMemory());
  const [region, setRegion] = useState<MostaRegion>(() => { const saved = typeof window !== 'undefined' ? readUserMemory().location : undefined; return saved === 'SA' ? 'sa' : saved === 'EG' ? 'eg' : detectMostaRegion(); });
  const [persona, setPersona] = useState<MostaPersona>(() => { const saved = typeof window !== 'undefined' ? readUserMemory() : null; return saved?.ageGroup === 'young' ? 'young' : saved?.gender || 'auto'; });
  const [speaking, setSpeaking] = useState(false);
  const [priceLock, setPriceLock] = useState(60);
  const lastOfferCount = useRef(0);
  const lockStartedAt = useRef(0);
  const [collapsed, setCollapsed] = useState(false);
  const greeted = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const stopTimers = useRef<Record<string, number>>({});
  const speechRef = useRef<SpeechRecognitionLike | null>(null);
  const sortedOffers = useMemo(() => [...offers].sort((a, b) => a.pricePiasters - b.pricePiasters).slice(0, 3), [offers]);
  const storeCount = new Set(sortedOffers.map(offer => offer.sellerKey || offer.seller)).size;
  const locale = ar ? 'ar-EG' : 'en-US';

  useEffect(() => () => { Object.values(stopTimers.current).forEach(window.clearTimeout); speechRef.current?.abort(); }, []);
  useEffect(() => {
    if (mode !== 'offers' || !sortedOffers.length) return;
    if (sortedOffers.length > lastOfferCount.current) navigator.vibrate?.(12);
    lastOfferCount.current = sortedOffers.length;
    lockStartedAt.current = Date.now();
    const timer = window.setInterval(() => setPriceLock(Math.max(0, 60 - Math.floor((Date.now() - lockStartedAt.current) / 1000))), 1000);
    return () => window.clearInterval(timer);
  }, [mode, sortedOffers.length]);
  const say = useCallback((text: string) => {
    const salutation = memory.name && !text.includes(memory.name) ? `${region === 'sa' ? 'يا هلا' : 'أهلاً'} يا ${memory.name}، ` : '';
    const phrase = region === 'sa' && text.startsWith('السلام عليكم') ? `${salutation}سمّ وش تدور؟` : region === 'eg' && persona === 'woman' && text.startsWith('السلام عليكم') ? `${salutation}موستا جابت لك أرخص سعر في مصر، قولي لي وش تحتاجين.` : text;
    setSpeaking(true);
    const started = speakMosta(phrase, region, persona, () => setSpeaking(true));
    if (!started) { setSpeaking(false); return; }
    window.speechSynthesis.onvoiceschanged = () => {};
    const check = window.setInterval(() => { if (!window.speechSynthesis.speaking) { setSpeaking(false); window.clearInterval(check); } }, 250);
  }, [memory.name, persona, region]);
  useEffect(() => {
    if (mode !== 'home') return;
    const collapse = () => { if (window.scrollY > 48) setCollapsed(true); };
    const greet = () => { if (!greeted.current) { greeted.current = true; const visit = registerVisit(); say(welcomeBackMessage(visit.memory, region, visit.returning)); } };
    window.addEventListener('scroll', collapse, { passive: true });
    window.addEventListener('pointerdown', greet, { once: true });
    return () => { window.removeEventListener('scroll', collapse); window.removeEventListener('pointerdown', greet); };
  }, [mode, region, say]);

  async function sendMessage() {
    const text = draft.trim();
    if (!text || sending) return;
    setDraft('');
    if (mode === 'home') {
      try { sessionStorage.setItem('fomo-offer-draft', text); } catch {}
      try {
        const response = await fetch('/api/agent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(3500) });
        const action = await response.json() as { href?: string; summary?: string };
        if (response.ok && action.href) { try { sessionStorage.setItem('mosta-agent-summary', action.summary || ''); } catch {} router.push(action.href); return; }
      } catch { /* deterministic local fallback below */ }
      if (/خصم|تخفيض|sale|عرض/i.test(text)) { router.push('/category/sale'); return; }
      if (/لحظ|فومو\s*كاش|flash|drop/i.test(text)) { router.push('/drops'); return; }
      if (/تاجر|متجر|أبيع|بيع|merchant|sell/i.test(text)) { router.push('/merchants'); return; }
      if (/سوق|ابحث|دور|منتج|جهاز|market/i.test(text)) { router.push('/market'); return; }
      router.push('/offers');
      return;
    }
    const nextMessages = [...messages, text];
    setMessages(nextMessages);
    setNotice('');
    if (step === 'item') {
      setDetails(current => ({ ...current, title: text }));
      const budgetMatch = text.match(/(?:\d[\d,.]*\s*(?:جنيه|جنيهًا|ج.م|ريال|ر.س|EGP|SAR))|(?:\d[\d,.]*)/i);
      const budget = budgetMatch ? Number(budgetMatch[0].replace(/[^\d.]/g, '')) : NaN;
      const cityMatch = text.match(/(?:في|بمدينة|مدينة)\s+([\p{L}\s-]{2,30})/u);
      const city = cityMatch?.[1]?.trim();
      if (Number.isFinite(budget) && budget > 0 && city) {
        const next = { title: text.replace(budgetMatch?.[0] || '', '').trim() || text, city, budget, currency: /SAR|ريال|ر\.س/i.test(text) ? 'SAR' as const : 'EGP' as const };
        setDetails(next);
        await publish(next);
      } else if (Number.isFinite(budget)) {
        setDetails({ title: text.replace(budgetMatch?.[0] || '', '').trim() || text, budget, currency: /SAR|ريال|ر\.س/i.test(text) ? 'SAR' : 'EGP' });
        setStep('city');
      } else {
        setDetails({ title: text, currency: 'EGP' });
        setStep('city');
      }
    } else if (step === 'city') {
      const budgetMatch = text.match(/\d[\d,.]*/);
      const budget = budgetMatch ? Number(budgetMatch[0].replace(/,/g, '')) : details.budget;
      if (budget) await publish({ title: details.title || nextMessages[0], city: text, budget, currency: details.currency || 'EGP' });
      else { setDetails(current => ({ ...current, city: text })); setStep('budget'); }
    } else if (step === 'budget' && details.city) {
      const budget = Number(text.replace(/[^\d.]/g, ''));
      if (Number.isFinite(budget) && budget > 0) await publish({ title: details.title || nextMessages[0], city: details.city, budget, currency: /SAR|ريال|ر\.س/i.test(text) ? 'SAR' : 'EGP' });
      else setNotice(ar ? 'أدخل الميزانية بالأرقام من فضلك.' : 'Enter your budget using numbers.');
    }
  }

  async function publish(request: RequestDetails) {
    if (!onCreateRequest) return;
    setSending(true);
    const success = await onCreateRequest(request);
    setSending(false);
    if (success) {
      setStep('done');
      setDetails(request);
      setNotice(ar ? 'تم نشر طلبك. سنعرض عروض المتاجر هنا.' : 'Your request is live. Store offers will appear here.');
    }
  }

  function playPreview(offer: MuseOfferCard) {
    const video = videoRefs.current[offer.id];
    if (!video) return;
    Object.values(videoRefs.current).forEach(item => { if (item && item !== video) item.pause(); });
    if (playing === offer.id) { video.pause(); setPlaying(null); return; }
    video.currentTime = 0;
    void video.play();
    setPlaying(offer.id);
    window.clearTimeout(stopTimers.current[offer.id]);
    stopTimers.current[offer.id] = window.setTimeout(() => { video.pause(); setPlaying(null); }, 5000);
  }

  function startVoiceInput() {
    const SpeechRecognition = (window as SpeechWindow).SpeechRecognition || (window as SpeechWindow).webkitSpeechRecognition;
    if (!SpeechRecognition) { setNotice(ar ? 'الإملاء الصوتي غير متاح في هذا المتصفح. يمكنك استخدام الإملاء من لوحة المفاتيح.' : 'Voice input is unavailable in this browser. You can use keyboard dictation.'); return; }
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = ar ? 'ar-EG' : 'en-US';
      recognition.interimResults = false;
      recognition.onresult = event => { const transcript = event.results[0]?.[0]?.transcript?.trim(); if (transcript) setDraft(current => current ? `${current} ${transcript}` : transcript); };
      recognition.onerror = () => setNotice(ar ? 'تعذر استخدام الميكروفون. تحقق من إذن المتصفح وحاول مجدداً.' : 'Microphone access failed. Check browser permission and try again.');
      recognition.onend = () => { if (speechRef.current === recognition) speechRef.current = null; };
      speechRef.current = recognition;
      setNotice(ar ? 'استمع الآن. تحدث لإضافة طلبك.' : 'Listening. Speak to add your request.');
      recognition.start();
    } catch { setNotice(ar ? 'تعذر بدء الإملاء الصوتي.' : 'Could not start voice input.'); }
  }

  const greeting = ar ? (memory.name ? `أهلاً ${memory.name}، إيه اللي بتدور عليه النهارده؟` : 'أهلاً، إيه اللي بتدور عليه النهارده؟') : (memory.name ? `Hi ${memory.name}, what are you looking for today?` : 'Welcome back. What are you looking for today?');
  const introduction = ar ? 'السلام عليكم، أنا موستا من فوموديل. اكتب أو قل لي الجهاز اللي تبيه وميزانيتك، وأقارن لك عروض المتاجر المتاحة.' : 'Hi, I’m Mosta from FomoDeal. Tell me the device and budget, and I’ll compare available store offers.';
  return <section className={`muse-thread muse-thread-${mode}`} dir={ar ? 'rtl' : 'ltr'} aria-label={ar ? 'محادثة التسوق' : 'Shopping conversation'}>
    {mode === 'home' && !collapsed && !draft && <header style={{ position: 'fixed', zIndex: 1, top: '32%', left: '50%', transform: 'translate(-50%, -50%)', width: 'min(620px, calc(100% - 32px))', display: 'grid', justifyItems: 'center', textAlign: 'center', gap: 10, padding: '18px 16px 12px', color: 'var(--foreground, #161616)' }}>
      <div className="home-market-strip"><Link href="/market"><span className="home-equalizer" aria-hidden="true"><i/><i/><i/></span>{ar?'السوق الحي ⚡':'Live market ⚡'}</Link><Link href="/drops"><BellRing size={15}/>{ar?'فومو كاش':'Fomo Cash'}</Link></div>
      <div className="home-mosta-greeting">{greeting}</div>
      <MostaMascot size="hero" isSpeaking={speaking} onClick={() => say(introduction)} />
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
        <select aria-label={ar?'الدولة':'Country'} value={memory.country || (region === 'sa' ? 'SA' : 'EG')} onChange={event => { const country = event.target.value as 'EG' | 'SA' | 'AE'; const nextRegion: MostaRegion = country === 'SA' ? 'sa' : country === 'EG' ? 'eg' : 'global'; setRegion(nextRegion); const updated = { ...memory, location: country, country }; setMemory(updated); saveUserMemory(updated); }}><option value="EG">🇪🇬 {ar?'مصر':'Egypt'}</option><option value="SA">🇸🇦 {ar?'السعودية':'Saudi Arabia'}</option><option value="AE">🇦🇪 {ar?'الإمارات':'UAE'}</option></select>
        <select aria-label={ar?'الصوت':'Voice'} value={persona} onChange={event => { const next = event.target.value as MostaPersona; setPersona(next); const updated = { ...memory, gender: next === 'man' || next === 'woman' ? next : memory.gender, ageGroup: next === 'young' ? 'young' as const : memory.ageGroup }; setMemory(updated); saveUserMemory(updated); }}><option value="auto">{ar?'تلقائي':'Auto'} ✨</option><option value="man">{ar?'رجل':'Man'} 👨</option><option value="woman">{ar?'امرأة':'Woman'} 👩</option><option value="young">{ar?'شبابي / طفل':'Youthful / child'} 🧒</option></select>
        <input aria-label={ar?'الاسم الذي تناديك به موستا':'Name Mosta should use'} placeholder={ar?'اسمك (اختياري)':'Your name (optional)'} value={memory.name || ''} maxLength={60} onChange={event => { const updated = { ...memory, name: event.target.value }; setMemory(updated); saveUserMemory(updated); }} />
        <select aria-label={ar?'الفئة العمرية':'Age group'} value={memory.ageGroup || 'adult'} onChange={event => { const updated = { ...memory, ageGroup: event.target.value as 'young' | 'adult' }; setMemory(updated); setPersona(current => updated.ageGroup === 'young' ? 'young' : current === 'young' ? 'auto' : current); saveUserMemory(updated); }}><option value="adult">{ar?'بالغ':'Adult'}</option><option value="young">{ar?'شبابي':'Youthful'}</option></select>
        <input aria-label={ar?'المدينة (اختياري)':'City (optional)'} placeholder={ar?'المدينة (اختياري)':'City (optional)'} value={memory.city || ''} maxLength={80} onChange={event => { const updated = { ...memory, city: event.target.value }; setMemory(updated); saveUserMemory(updated); }} />
      </div>
      <button type="button" onClick={() => say(introduction)}>{ar?'تحدث مع موستا 🎙️':'Talk to Mosta 🎙️'}</button>
      <strong>{ar ? 'موستا · مساعد فوموديل الذكي' : 'Mosta.me · FomoDeal smart assistant'}</strong>
      <span>{ar ? 'اكتب الجهاز وميزانيتك، وسأقارن لك عروض المتاجر المتاحة لتختار الأنسب ⚡' : 'Tell me the device and budget. I’ll compare current store offers so you can choose what fits ⚡'}</span>
      <Link className="muse-market-switch" href="/market">{ar ? 'قارن عروض المتاجر الآن ⚡' : 'Compare store offers ⚡'}</Link>
    </header>}
    {mode === 'offers' && <>
      <header className="muse-thread-heading">
        <MostaMascot size="sm" />
        <div><strong>{ar ? 'مساعد فوموديل' : 'FomoDeal assistant'}</strong><small>{ar ? 'أخبرنا بما تبحث عنه وسنساعدك في العثور عليه' : 'Tell us what you need and we will help you find it'}</small></div>
      </header>
      <div className="muse-messages" aria-live="polite">
        <p className="muse-bubble muse-assistant"><MostaMascot size="sm" />{ar ? 'مرحباً! ما الجهاز الذي تبحث عنه؟ اكتب اسم المنتج، ثم المدينة والميزانية.' : 'Hello! What device are you looking for? Share the item, then your city and budget.'}</p>
        {messages.map((message, index) => <p className="muse-bubble muse-customer" key={`${index}-${message}`}>{message}</p>)}
        {step === 'city' && <p className="muse-bubble muse-assistant"><MostaMascot size="sm" />{ar ? 'في أي مدينة؟ ويمكنك كتابة الميزانية مع المدينة.' : 'Which city? You can include your budget too.'}</p>}
        {step === 'budget' && <p className="muse-bubble muse-assistant"><MostaMascot size="sm" />{ar ? 'ما الميزانية المناسبة لك؟' : 'What budget works for you?'}</p>}
        {notice && <p className="muse-thread-notice" role="status">{notice}</p>}
      </div>
      <div className={`muse-search-card ${searching ? 'is-searching' : ''}`} role="status">
        <span className="muse-search-dot" aria-hidden="true" />
        <div><strong>{searching ? (ar ? 'جاري البحث في المتاجر المعتمدة...' : 'Searching trusted stores…') : sortedOffers.length ? (ar ? `مقارنة الأسعار عبر ${new Intl.NumberFormat('ar-EG').format(storeCount)} متاجر موثقة` : `Comparing prices across ${storeCount} verified stores`) : (ar ? 'سنبدأ مقارنة الأسعار عند وصول العروض' : 'Price comparison starts when offers arrive')}</strong>
          <small>{ar ? 'تظهر العروض المتاحة هنا فور وصولها' : 'Available offers appear here as they arrive'}</small></div>
        {!searching && sortedOffers.length > 0 && <span className="muse-search-check"><Check size={16}/></span>}
      </div>
      {sortedOffers.length > 0 && <div className="muse-live-stream" aria-live="polite"><strong>العروض الواردة من المتاجر</strong><span>تجميد السعر {`00:${String(priceLock).padStart(2, '0')}`} ⚡</span></div>}
      {sortedOffers.length > 0 && <section className="muse-comparison-card" aria-label={ar ? 'مقارنة الأسعار' : 'Price comparison'}>
        <div className="muse-comparison-heading"><strong>{ar ? 'مقارنة الأسعار المتاحة' : 'Available price comparison'}</strong><span>{ar ? 'عروض المتاجر على فوموديل' : 'FomoDeal store offers'}</span></div>
        <div className="muse-comparison-local"><span>{sortedOffers[0].verified ? (ar ? 'أفضل عرض من متجر موثق' : 'Best offer from a verified store') : (ar ? 'أقل عرض متاح حالياً' : 'Lowest offer currently available')}</span><strong>{new Intl.NumberFormat(locale, { style: 'currency', currency: sortedOffers[0].currency, maximumFractionDigits: 2 }).format(sortedOffers[0].pricePiasters / 100)}</strong><small>{sortedOffers[0].seller}</small></div>
        <div className="muse-comparison-sources">{externalPriceBenchmarkStatus.sources.map(source => <span key={source}><bdi>{source}</bdi><small>{ar ? 'مصدر الأسعار غير متصل' : 'Price feed not connected'}</small></span>)}</div>
        <small className="muse-comparison-note">{ar ? 'لا نعرض نسبة توفير مقارنةً بهذه المنصات حتى يتوفر سعر موثق ومحدّث منها.' : 'Savings versus these platforms are not shown until verified, current prices are connected.'}</small>
        <ShareButton path="/offers" title={sortedOffers[0].title} shareText={ar ? 'قارن عروض المتاجر على فوموديل مع موستا' : 'Compare store offers on FomoDeal with Mosta'} />
      </section>}
      {sortedOffers.length > 0 && <>
        <p className="muse-offers-intro">{ar ? 'لقيت لك خيارات ضمن ميزانيتك' : 'Here are options within your budget'}</p>
        <div className="muse-offer-list">
          {sortedOffers.map((offer, index) => <article className="muse-offer-card" key={offer.id}>
            <div className="muse-offer-media">
              <video ref={node => { videoRefs.current[offer.id] = node; }} src={offer.videoUrl} playsInline muted preload="metadata" onEnded={() => setPlaying(null)} aria-label={ar ? `فيديو ${offer.title}` : `${offer.title} video`} />
              <button type="button" className="muse-preview-button" onClick={() => playPreview(offer)} aria-label={playing === offer.id ? (ar ? 'إيقاف معاينة الفيديو' : 'Pause video preview') : (ar ? 'تشغيل معاينة فيديو لمدة خمس ثوانٍ' : 'Play five-second video preview')}>
                {playing === offer.id ? <Pause size={15} /> : <Play size={15} fill="currentColor" />}<span>{ar ? 'فيديو ٥ ثوانٍ' : '5-second video'}</span>
              </button>
              {index === 0 && <span className="muse-lowest-badge">{ar ? 'أقل سعر' : 'Lowest price'}</span>}
            </div>
            <div className="muse-offer-info"><h3>{offer.title}</h3><span>{offer.seller}{offer.verified?' · متجر موثق':''}{Number.isFinite(offer.distanceMeters)?` · على بُعد ${new Intl.NumberFormat('ar-EG').format(Number(offer.distanceMeters))}م`:''}{offer.rating?` · ⭐ ${offer.rating.toFixed(1)}`:''}</span><strong>{new Intl.NumberFormat(locale, { style: 'currency', currency: offer.currency, maximumFractionDigits: 2 }).format(offer.pricePiasters / 100)}</strong></div>
            {confirmed === offer.id ? <div className="muse-confirmed"><Check size={16} />{ar ? 'تم تأكيد الطلب' : 'Order confirmed'}</div> : <div className="muse-confirm-actions"><button type="button" className="muse-cancel-button" onClick={() => setNotice(ar ? 'يمكنك اختيار عرض آخر متى شئت.' : 'You can choose another offer at any time.')}>{ar ? 'إلغاء' : 'Cancel'}</button><button type="button" className="muse-confirm-button" disabled={sending} onClick={async () => { setSending(true); const success = await onConfirmOffer?.(offer.id); if (success) setConfirmed(offer.id); setSending(false); }}>{ar ? 'تأكيد الطلب' : 'Confirm order'}</button></div>}
            {confirmed === offer.id && <DopamineRewardCard/>}
          </article>)}
        </div>
      </>}
    </>}
    <form className="muse-composer" onSubmit={event => { event.preventDefault(); void sendMessage(); }}>
      <input ref={fileInput} type="file" accept="image/*" capture="environment" hidden onChange={event => { if (event.currentTarget.files?.[0]) setNotice(ar ? 'تم اختيار صورة للمنتج. اكتب اسمه والمدينة والميزانية لإكمال الطلب.' : 'A product photo was selected. Add the item, city, and budget to continue.'); event.currentTarget.value = ''; }} />
      <button type="button" className="muse-tool-button" onClick={() => fileInput.current?.click()} aria-label={ar ? 'إرفاق صورة' : 'Attach a photo'}><Camera size={19}/></button>
      <button type="button" className="muse-tool-button" onClick={startVoiceInput} aria-label={ar ? 'الإدخال الصوتي' : 'Voice input'}><Mic size={19}/></button>
      <input value={draft} onFocus={() => setCollapsed(true)} onChange={event => { setDraft(event.target.value); setCollapsed(Boolean(event.target.value)); if (event.target.value.trim().length > 4) rememberInterest(event.target.value.slice(0, 60)); }} maxLength={300} placeholder={ar ? 'اسأل موستا: آيفون 15 برو 256 جيجا بأقل سعر...' : 'Ask Mosta: iPhone 15 Pro 256GB at the best price…'} aria-label={ar ? 'اكتب طلبك' : 'Write your request'} />
      <button className="muse-send-button" type="submit" disabled={!draft.trim() || sending} aria-label={ar ? 'إرسال' : 'Send'}><Send size={18}/></button>
    </form>
  </section>;
}
