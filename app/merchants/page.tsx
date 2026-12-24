'use client';

import { useEffect, useState } from 'react';
import { Crown } from 'lucide-react';
import { MerchantPortal } from '@/components/merchant-portal';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from '@/components/site';

const PRO_KEY_PREFIX = 'fomoos-pro-active:v1:';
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
  const [active, setActive] = useState(false);
  const [copiedTemplate, setCopiedTemplate] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;
    const db = getSupabase();
    const sync = (userId?: string) => {
      const key = `${PRO_KEY_PREFIX}${userId || 'visitor'}`;
      setStorageKey(key);
      try { setActive(window.sessionStorage.getItem(key) === 'active'); } catch { setActive(false); }
    };
    if (!db) {
      sync();
      return;
    }
    void db.auth.getSession().then(({ data }) => {
      if (mounted) sync(data.session?.user.id);
    });
    const { data: { subscription } } = db.auth.onAuthStateChange((_event, session) => sync(session?.user.id));
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  function activatePro() {
    setActive(true);
    try { window.sessionStorage.setItem(storageKey, 'active'); } catch { /* Keep the current page state when storage is unavailable. */ }
  }

  async function copyTemplate(index: number) {
    try {
      await navigator.clipboard.writeText(recoveryTemplates[index]);
      setCopiedTemplate(index);
      window.setTimeout(() => setCopiedTemplate(current => current === index ? null : current), 1800);
    } catch {
      setCopiedTemplate(null);
    }
  }

  return <>
    <section className="merchant-card pro-activation-card" aria-labelledby="fomoos-pro-title">
      <h2 id="fomoos-pro-title"><Crown size={20} aria-hidden="true"/> {ar ? 'باقة FomoOS Pro 👑' : 'FomoOS Pro 👑'}</h2>
      <strong className="price">299 EGP / 99 SAR {ar ? 'شهرياً' : '/ month'}</strong>
      <p>{ar ? 'رادار أسعار المنافسين بالذكاء الاصطناعي وقوالب جاهزة لاستعادة السلات عبر واتساب.' : 'AI Competitor Price Radar and ready-to-send WhatsApp cart recovery templates.'}</p>
      <button type="button" className={active ? 'secondary' : 'primary'} onClick={activatePro} aria-pressed={active}>
        {active ? (ar ? 'مفعّل ✅' : 'Active ✅') : (ar ? 'تفعيل FomoOS Pro' : 'Activate FomoOS Pro')}
      </button>
      <p className="muted" role="status">{active
        ? (ar ? 'تم تفعيل ميزات Pro لهذه الجلسة. لا يتم تحصيل اشتراك من هذا الزر.' : 'Pro features are active for this session. This button does not charge a subscription.')
        : (ar ? 'يُحفظ التفعيل في الجلسة الحالية؛ الدفع غير متصل بهذه الصفحة.' : 'Activation is saved for this session; billing is not connected on this page.')}</p>
      {active && <div className="pro-unlocked-features">
        <section className="merchant-card pro-feature-card" aria-labelledby="competitor-radar-title">
          <h3 id="competitor-radar-title">{ar ? 'رادار أسعار المنافسين' : 'AI Competitor Price Radar'}</h3>
          <p className="muted">{ar ? 'تظهر المقارنة عند توفر عروض مطابقة حديثة من السوق؛ لن تُعرض وفورات بلا بيانات داعمة.' : 'Comparisons appear when recent matching market listings exist; savings are withheld when supporting data is missing.'}</p>
        </section>
        <section className="merchant-card pro-feature-card" aria-labelledby="cart-recovery-title">
          <h3 id="cart-recovery-title">{ar ? 'قوالب استعادة السلة عبر واتساب' : 'WhatsApp cart recovery templates'}</h3>
          {recoveryTemplates.map((template, index) => <div className="pro-template" key={template}>
            <p dir="auto">{template}</p>
            <button type="button" className="pill" onClick={() => void copyTemplate(index)}>{copiedTemplate === index ? (ar ? 'تم النسخ ✅' : 'Copied ✅') : (ar ? 'نسخ القالب' : 'Copy template')}</button>
          </div>)}
        </section>
      </div>}
    </section>
    <MerchantPortal />
    <style jsx global>{`
      main.merchant-page > section.fomoos-pro-card{display:none}
      .pro-activation-card>.price{display:block;margin:.75rem 0}
      .pro-unlocked-features{display:grid;gap:1rem;margin-top:1rem}
      .pro-feature-card{margin:0}
      .pro-template{display:grid;gap:.55rem;padding:.75rem 0;border-top:1px solid #ffffff18}
      .pro-template p{margin:0}
    `}</style>
  </>;
}
