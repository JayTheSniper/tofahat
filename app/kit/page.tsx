'use client';
import Link from 'next/link';
import { useLocale } from '@/components/site';
import { ShareButton } from '@/components/share-button';
export default function KitPage(){
 const ar=useLocale()==='ar';
 return <main><section className="panel kit-feature">
  <span className="hero-label">Fomo Deal Kit</span>
  <h1>{ar?'فومو ديل كيت':'Fomo Deal Kit'}</h1>
  <p>{ar?'باقة حماية اختيارية عند شراء جهاز مؤهل.':'An optional protection bundle with eligible device purchases.'}</p>
  <strong className="price">{ar?'649 ج.م':'EGP 649'}</strong>
  <p>{ar?'تظهر الباقة ضمن خيارات الطلب عند توفر الشراء. راجع محتوياتها وشروط الضمان مع البائع قبل الدفع.':'The kit appears in eligible checkout options. Confirm contents and warranty terms with the seller before paying.'}</p>
  <Link className="primary" href="/#market-list">{ar?'تصفح الأجهزة':'Browse devices'}</Link>
  <ShareButton path="/kit" title="Fomo Deal Kit"/>
 </section><section className="panel"><h2>{ar?'الضمان والاسترداد':'Warranty and returns'}</h2>
 <p>{ar?'تختلف تغطية الضمان بحسب الجهاز والبائع. راجع الشروط قبل تأكيد الطلب.':'Warranty coverage depends on the device and seller. Review the terms before confirming an order.'}</p>
 <Link className="pill inline-block" href="/refund-policy">{ar?'سياسة الاسترداد':'Refund policy'}</Link></section></main>;
}
