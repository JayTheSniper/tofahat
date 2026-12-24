'use client';

import { useEffect, useState } from 'react';
import { Crown, ExternalLink } from 'lucide-react';
import { MerchantPortal } from '@/components/merchant-portal';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from '@/components/site';

const PRO_KEY_PREFIX = 'fomoos-pro-active:v2:';
const connectorPlatforms = [
  { id: 'salla', label: 'سلة' },
  { id: 'zid', label: 'زد' },
  { id: 'shopify', label: 'Shopify' },
  { id: 'tradeling', label: 'Tradeling' },
] as const;

export default function Page() {
  const ar = useLocale() === 'ar';
  const recoveryTemplates = ar ? [
    'يا هلا! سلتك لسه محفوظة في فوموديل. تحب أساعدك تكمل طلبك؟',
    'تذكير ودي: المنتجات اللي اخترتها ما زالت في سلتك. لو تحتاج تفاصيل أو مساعدة، إحنا جاهزين.',
  ] : [
    'Hi! Your cart is still saved on FomoDeal. Would you like help finishing your order?',
    'A quick reminder: the items you picked are still in your cart. Reply if you need any details or help.',
  ];
  const [storageKey, setStorageKey] = useState(`${PRO_KEY_PREFIX}visitor`);
  const [accessToken, setAccessToken] = useState('');
  const [active, setActive] = useState(false);
  const [proStatus, setProStatus] = useState('');
  const [connectorStatus, setConnectorStatus] = useState('');
  const [connectorBusy, setConnectorBusy] = useState(false);
  const [whatsAppStatus, setWhatsAppStatus] = useState('');

  useEffect(() => {
    let mounted = true;
    const db = getSupabase();
    const sync = async (token?: string, userId?: string) => {
      const key = `${PRO_KEY_PREFIX}${userId || 'visitor'}`;
      setStorageKey(key);
      setAccessToken(token || '');
      let fallback = false;
      try { fallback = window.localStorage.getItem(key) === 'active'; } catch { /* Storage is optional. */ }
      setActive(fallback);
      if (!token) return;
      try {
        const response = await fetch('/api/merchants', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
        if (!response.ok) return;
        const data = await response.json() as { proActive?: boolean; connectorRequest?: string | null };
        if (!mounted) return;
        setActive(data.proActive === true);
        try {
          if (data.proActive) window.localStorage.setItem(key, 'active');
          else window.localStorage.removeItem(key);
        } catch { /* Supabase remains the durable source when available. */ }
        if (data.connectorRequest) setConnectorStatus(ar ? `طلب الربط المحفوظ: ${data.connectorRequest}` : `Saved connector request: ${data.connectorRequest}`);
      } catch { /* localStorage is the requested fallback when Supabase is unavailable. */ }
    };
    if (!db) {
      void sync();
      return;
    }
    void db.auth.getSession().then(({ data }) => {
      if (mounted) void sync(data.session?.access_token, data.session?.user.id);
    });
    const { data: { subscription } } = db.auth.onAuthStateChange((_event, session) => {
      void sync(session?.access_token, session?.user.id);
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [ar]);

  async function activatePro() {
    const nextActive = !active;
    setActive(nextActive);
    try {
      if (nextActive) window.localStorage.setItem(storageKey, 'active');
      else window.localStorage.removeItem(storageKey);
    } catch { /* Keep the current page state when storage is unavailable. */ }
    setProStatus(nextActive
      ? (ar ? 'تم التفعيل. لا يتم تحصيل اشتراك من هذا الزر.' : 'Activated. This button does not charge a subscription.')
      : (ar ? 'تم إيقاف التفعيل.' : 'Activation turned off.'));
    if (!accessToken) return;
    try {
      const response = await fetch('/api/merchants', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'pro', active: nextActive }),
      });
      if (!response.ok) setProStatus(ar ? 'تعذر حفظ الحالة في حسابك؛ تم الاحتفاظ بها محلياً.' : 'Could not save to your account; kept locally on this device.');
    } catch {
      setProStatus(ar ? 'تعذر الاتصال؛ تم الاحتفاظ بالحالة محلياً.' : 'Connection failed; kept the status locally.');
    }
  }

  async function requestConnector(platform: string) {
    if (connectorBusy) return;
    setConnectorBusy(true);
    setConnectorStatus('');
    try {
      if (!accessToken) {
        setConnectorStatus(ar ? 'سجّل الدخول لحفظ طلب الربط. يلزم إعداد موافقة المزود قبل مزامنة المنتجات.' : 'Sign in to save the connector request. Provider authorization must be configured before products can sync.');
        return;
      }
      const response = await fetch('/api/merchants', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'connector', platform }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok && response.status !== 202) throw new Error(data.error || 'Connector request failed.');
      const label = connectorPlatforms.find(item => item.id === platform)?.label || platform;
      setConnectorStatus(ar
        ? `تم حفظ طلب ربط ${label}. يلزم إعداد OAuth من المزود قبل استيراد المنتجات.`
        : `${label} connector request saved. Provider OAuth must be configured before products can import.`);
    } catch (error) {
      setConnectorStatus(error instanceof Error ? error.message : (ar ? 'تعذر حفظ طلب الربط.' : 'Could not save connector request.'));
    } finally {
      setConnectorBusy(false);
    }
  }

  function sendWhatsAppTemplate(index: number) {
    const text = recoveryTemplates[index];
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    setWhatsAppStatus(ar ? 'تم فتح واتساب بالرسالة؛ أكّد الإرسال من التطبيق.' : 'WhatsApp opened with the message. Confirm sending in the app.');
  }

  return <>
    <section className="merchant-card pro-activation-card" aria-labelledby="fomoos-pro-title">
      <h2 id="fomoos-pro-title"><Crown size={20} aria-hidden="true"/> {ar ? 'باقة FomoOS Pro 👑' : 'FomoOS Pro 👑'}</h2>
      <strong className="price">299 EGP / 99 SAR {ar ? 'شهرياً' : '/ month'}</strong>
      <p>{ar ? 'رادار أسعار المنافسين بالذكاء الاصطناعي وقوالب جاهزة لاستعادة السلات عبر واتساب.' : 'AI Competitor Price Radar and ready-to-send WhatsApp cart recovery templates.'}</p>
      <button type="button" className={active ? 'secondary' : 'primary'} onClick={() => void activatePro()} aria-pressed={active}>
        {active ? (ar ? 'مفعّل ✅' : 'Active ✅') : (ar ? 'تفعيل FomoOS Pro' : 'Activate FomoOS Pro')}
      </button>
      <p className="muted" role="status">{proStatus || (active
        ? (ar ? 'حالة التفعيل محفوظة لحسابك أو محلياً.' : 'Activation is saved to your account or locally.')
        : (ar ? 'التفعيل لا يخصم رسوم الاشتراك تلقائياً.' : 'Activation does not automatically charge the subscription fee.'))}</p>
      {active && <div className="pro-unlocked-features">
        <section className="merchant-card pro-feature-card" aria-labelledby="competitor-radar-title">
          <h3 id="competitor-radar-title">{ar ? 'رادار أسعار المنافسين' : 'AI Competitor Price Radar'}</h3>
          <p className="muted">{ar ? 'تظهر المقارنة عند توفر عروض مطابقة حديثة من السوق؛ لن تُعرض وفورات بلا بيانات داعمة.' : 'Comparisons appear when recent matching market listings exist; savings are withheld when supporting data is missing.'}</p>
        </section>
        <section className="merchant-card pro-feature-card" aria-labelledby="cart-recovery-title">
          <h3 id="cart-recovery-title">{ar ? 'قوالب استعادة السلة عبر واتساب' : 'WhatsApp cart recovery templates'}</h3>
          {recoveryTemplates.map((template, index) => <div className="pro-template" key={template}>
            <p dir="auto">{template}</p>
            <button type="button" className="pill whatsapp-action" onClick={() => sendWhatsAppTemplate(index)} aria-label={ar ? 'إرسال القالب عبر واتساب' : 'Send template with WhatsApp'}>
              <svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16.02 3.2A12.72 12.72 0 0 0 5.1 22.43L3.3 29l6.74-1.77A12.73 12.73 0 1 0 16.02 3.2Zm0 23.13c-1.95 0-3.87-.52-5.55-1.5l-.4-.23-4 .99 1.06-3.88-.26-.41a10.42 10.42 0 1 1 9.15 5.03Zm5.72-7.8c-.31-.16-1.84-.91-2.13-1.01-.29-.1-.5-.16-.7.16-.21.31-.81 1.01-.99 1.22-.18.2-.36.23-.67.08-.31-.16-1.32-.49-2.52-1.56-.93-.83-1.56-1.85-1.74-2.16-.18-.31-.02-.48.14-.64.14-.14.31-.36.47-.54.16-.18.21-.31.31-.52.1-.2.05-.39-.03-.54-.08-.16-.7-1.68-.96-2.3-.25-.61-.51-.53-.7-.54h-.6c-.21 0-.54.08-.83.39-.28.31-1.09 1.07-1.09 2.6 0 1.54 1.12 3.02 1.27 3.23.15.2 2.2 3.36 5.33 4.71.74.32 1.32.51 1.77.65.74.24 1.42.2 1.96.12.6-.09 1.84-.75 2.1-1.48.26-.72.26-1.34.18-1.47-.08-.13-.28-.2-.6-.36Z"/></svg>
              {ar ? 'فتح واتساب' : 'Open WhatsApp'}
            </button>
          </div>)}
          <p className="muted" role="status">{whatsAppStatus}</p>
        </section>
      </div>}
    </section>

    <section className="merchant-card connector-card" aria-labelledby="wholesale-connect-title">
      <h2 id="wholesale-connect-title">{ar ? 'ربط مخزون الجملة والمتاجر (سلة · زد · Shopify · Tradeling) ⚡' : 'Connect wholesale and store inventory (Salla · Zid · Shopify · Tradeling) ⚡'}</h2>
      <p className="muted">{ar ? 'اختر مزوداً لحفظ طلب الربط. استيراد المنتجات يبدأ بعد تفعيل OAuth وتفويض حساب المتجر؛ لا نعلن مزامنة قبل إتمامها.' : 'Choose a provider to save a connection request. Product import starts after OAuth is configured and the store account is authorized; no sync is reported before that.'}</p>
      <div className="connector-options">{connectorPlatforms.map(platform => <button key={platform.id} type="button" className="secondary" disabled={connectorBusy} onClick={() => void requestConnector(platform.id)}>
        <ExternalLink size={16} aria-hidden="true"/>{ar ? `ربط ${platform.label}` : `Connect ${platform.label}`}
      </button>)}</div>
      {connectorStatus && <p className="muted" role="status">{connectorStatus}</p>}
    </section>

    <MerchantPortal />
    <style jsx global>{`
      main.merchant-page > section.fomoos-pro-card{display:none}
      .pro-activation-card>.price{display:block;margin:.75rem 0}
      .pro-unlocked-features{display:grid;gap:1rem;margin-top:1rem}
      .pro-feature-card{margin:0}
      .pro-template{display:grid;gap:.55rem;padding:.75rem 0;border-top:1px solid #ffffff18}
      .pro-template p{margin:0}
      .connector-options{display:flex;gap:.75rem;flex-wrap:wrap;margin-top:1rem}
      .whatsapp-action{display:inline-flex;align-items:center;justify-content:center;gap:.5rem}
      .whatsapp-action svg{width:18px;height:18px}
    `}</style>
  </>;
}
