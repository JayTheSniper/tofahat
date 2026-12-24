'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowLeft, Calculator, QrCode, Store, TrendingUp } from 'lucide-react';
import { qrDataUrl } from '@/lib/venue-qr';
import { regions } from '@/lib/regions';
import { useRegion } from './regional-settings';
import { useLocale } from './site';

const merchantQr = qrDataUrl('https://fomodeal.com/merchants');

export function MerchantGrowthPitch() {
  const ar = useLocale() === 'ar';
  const pathname = usePathname();
  const selection = useRegion();
  const currency = selection ? regions[selection.region].currency : 'EGP';
  const [price, setPrice] = useState('1000');
  const [units, setUnits] = useState('20');
  const amount = Math.max(0, Number(price) || 0) * Math.max(0, Number(units) || 0);
  const money = useMemo(() => new Intl.NumberFormat(ar ? 'ar-EG' : 'en-US', {
    style: 'currency', currency, maximumFractionDigits: 0,
  }), [ar, currency]);
  const nextHref = pathname === '/merchants' ? '#merchant-account' : '#sell-listing-form';

  return <section className="merchant-growth" aria-labelledby="merchant-growth-title">
    <div className="merchant-growth-hero">
      <div className="merchant-growth-copy">
        <span className="merchant-growth-eyebrow"><Store size={16}/>{ar ? 'للتجار والمتاجر' : 'FOR STORES AND SELLERS'}</span>
        <h2 id="merchant-growth-title">{ar ? 'حوّل المخزون الراكد إلى مبيعات.' : 'Turn slow-moving stock into sales.'}</h2>
        <p>{ar ? 'اعرض منتجاتك أمام مشترين قريبين، وتابع المخزون والطلبات من لوحة واحدة.' : 'Put your products in front of nearby buyers and manage inventory and orders in one place.'}</p>
        <div className="merchant-growth-actions">
          <Link className="merchant-growth-primary" href={nextHref}>{ar ? 'ابدأ البيع الآن' : 'Start selling'}<ArrowLeft size={18}/></Link>
          <Link className="merchant-growth-secondary" href="/merchants">{ar ? 'لوحة المتجر' : 'Merchant portal'}</Link>
        </div>
        <div className="merchant-growth-trust"><span><ArrowDownRight size={16}/>{ar ? '0% لأول 30 يوماً، ثم من 5% إلى 2.5%' : '0% for 30 days, then 5% down to 2.5%'}</span><span><TrendingUp size={16}/>{ar ? 'FomoOS للمخزون والإيصالات الرقمية مجاني 100% للأبد' : 'FomoOS inventory and digital receipts are 100% free forever'}</span></div>
      </div>
      <aside className="merchant-growth-qr">
        <Image src={merchantQr} alt={ar ? 'رمز QR لفتح بوابة التاجر' : 'QR code to open the merchant portal'} width={148} height={148} unoptimized />
        <span className="merchant-growth-qr-caption"><QrCode size={16}/>{ar ? 'امسح الرمز لفتح بوابة المتجر' : 'Scan to open the merchant portal'}</span>
        <small>{ar ? 'أو شارك fomodeal.com/merchants' : 'Or share fomodeal.com/merchants'}</small>
      </aside>
    </div>

    <div className="merchant-growth-lower">
      <div className="merchant-growth-fees">
        <div className="merchant-growth-section-title"><span><Calculator size={18}/></span><div><h3>{ar ? 'احسب الفرق قبل ما تبيع' : 'See the difference before you sell'}</h3><p>{ar ? 'العمولة تتدرج بعد أول 30 يوماً من 5% إلى 2.5% مع نمو مبيعاتك.' : 'After the first 30 days, your rate steps down from 5% to 2.5% as sales grow.'}</p></div></div>
        <div className="merchant-fee-inputs">
          <label>{ar ? 'متوسط سعر المنتج' : 'Average item price'}<span><input inputMode="decimal" type="number" min="0" value={price} onChange={event => setPrice(event.target.value)} /><bdi>{currency}</bdi></span></label>
          <label>{ar ? 'مبيعات شهرية متوقعة' : 'Expected monthly sales'}<span><input inputMode="numeric" type="number" min="0" step="1" value={units} onChange={event => setUnits(event.target.value)} /><bdi>{ar ? 'قطعة' : 'items'}</bdi></span></label>
        </div>
        <div className="merchant-fee-results">
          <div className="merchant-fee-current"><span>{ar ? 'أول 30 يوماً' : 'First 30 days'}</span><strong>{money.format(0)}</strong><small>{ar ? 'عمولة 0%' : '0% commission'}</small></div>
          <div><span>{ar ? 'بعدها · تبدأ من 5%' : 'Then · starts at 5%'}</span><strong>{money.format(amount * .05)}</strong><small>{ar ? 'على المبيعات المكتملة' : 'on completed sales'}</small></div>
          <div><span>{ar ? 'مع نمو المبيعات · 2.5%' : 'As sales grow · 2.5%'}</span><strong>{money.format(amount * .025)}</strong><small>{ar ? 'أقل معدل في Founder Tier' : 'Founder Tier minimum'}</small></div>
          <div><span>{ar ? 'مقارنة 12%–18%' : '12%–18% comparison'}</span><strong>{money.format(amount * .12)}–{money.format(amount * .18)}</strong><small>{ar ? 'افتراضات سوقية' : 'market scenarios'}</small></div>
        </div>
        <p className="merchant-fee-note">{ar ? '0% عمولة للتجار المؤسسين لأول 30 يوماً — وبعدها عمولة متناقصة ذكية من 5% إلى 2.5% فقط (الأقل في السوق). الحسبة على قيمة المنتجات فقط ولا تشمل الشحن أو الضرائب. رسوم المنصات الأخرى تختلف حسب الفئة والبلد والخدمات.' : 'Founder merchants pay 0% commission for the first 30 days, then a smart declining rate from 5% to 2.5% only (the lowest in the market). Calculations use item value and exclude shipping and taxes. Other marketplace fees vary by category, country, and services.'}</p>
      </div>
      <div className="merchant-growth-volume">
        <span className="merchant-growth-volume-icon"><TrendingUp size={20}/></span>
        <h3>{ar ? 'مساحة أكبر لنمو متجرك' : 'More room for your store to grow'}</h3>
        <p>{ar ? '0% عمولة لأول 30 يوماً. بعدها تبدأ العمولة من 5% وتنخفض 0.25 نقطة مئوية مع كل عملية بيع مكتملة حتى 2.5%. ويتضمن FomoOS إدارة المخزون والإيصالات الرقمية مجاناً 100% للأبد.' : 'Pay 0% commission for 30 days. After that, the rate starts at 5% and drops by 0.25 percentage points per completed sale to 2.5%. FomoOS inventory and digital receipts stay 100% free forever.'}</p>
        <Link href="/merchants">{ar ? 'افتح لوحة التاجر' : 'Open merchant portal'}<ArrowLeft size={16}/></Link>
      </div>
    </div>
  </section>;
}
