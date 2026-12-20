'use client';
import Link from 'next/link';
import { useLocale } from './site';
import { commerceEnabled } from '@/lib/features';
import { words } from '@/lib/market';
const content = {
  terms: {
    ar: ['استخدام السوق','يجب أن تكون بيانات الإعلان دقيقة وأن يملك البائع حق بيع الجهاز. تخضع الطلبات لتأكيد توفر الجهاز وشروط الدفع المعروضة قبل إتمامها.','الرسوم','تبلغ عمولة البائع الفرد 7% وعمولة المتجر المعتمد 4.5%. رسوم الفحص 500 ج.م. تخضع الخدمات الاختيارية لموافقتك.','لا تحد هذه الشروط من حقوق المستهلك الإلزامية.'],
    en: ['Using the marketplace','Listings must be accurate and sellers must have the right to sell the device. Orders depend on availability and the payment terms shown before completion.','Fees','Seller commission is 7% for individuals and 4.5% for certified shops. Inspection costs EGP 500. Optional services require your consent.','Mandatory consumer rights remain in force.']
  },
  privacy: {
    ar: ['البيانات التي نستخدمها','نعالج بيانات الحساب والإعلانات والطلبات لتقديم خدمات السوق وإدارة المعاملات.','مشاركة البيانات','تُستخدم بيانات الطلب بالقدر اللازم لتقديم الخدمة والفحص ودعم المعاملات.','يمكنك طلب الوصول إلى بياناتك أو تصحيحها عبر قنوات الدعم المتاحة في حسابك.'],
    en: ['Data we use','We process account, listing and order information to operate the marketplace and manage transactions.','Data sharing','Order information is used as needed to provide inspection and transaction support.','You may request access or correction through the support channels available in your account.']
  },
  refund: {
    ar: ['طلبات الاسترجاع','لا نقدم استرداداً اختيارياً خارج الحالات التي يوجبها القانون أو تنص عليها شروط الطلب. يمكنك الإبلاغ عن مشكلة أو طلب الاسترجاع من دعم الطلب وفق الحقوق القانونية.','الفحص والتسليم','إثبات التسليم يؤكد الاستلام التشغيلي فقط ولا يسقط حقوق المستهلك الإلزامية.','تظل الحقوق القانونية المتعلقة بالعيوب والاسترداد سارية.'],
    en: ['Return requests','We do not offer discretionary refunds outside applicable legal rights or the order terms. You can report an issue or request a return through order support.','Inspection and handover','Handover evidence records receipt and does not waive mandatory consumer rights.','Statutory rights concerning defects and refunds remain applicable.']
  }
};
export function InfoPage({kind}: {kind:keyof typeof content}) {
  const locale=useLocale(), w=words[locale], lines=content[kind][locale];
  return <main><h1 className="text-3xl font-black mt-6">{w[kind]}</h1><section className="panel">
    <h2>{lines[0]}</h2><p>{lines[1]}</p><h2 className="mt-4">{lines[2]}</h2><p>{kind==='terms' && !commerceEnabled
      ? (locale==='ar'?'جدول الرسوم الجديد قيد المراجعة ولم يُفعّل بعد.':'The new fee schedule is pending activation.')
      : lines[3]}</p><p className="mt-4">{lines[4]}</p>
  </section><Link href="/" className="pill inline-block mt-5">{w.back}</Link></main>;
}
export function ServicePage({kind}: {kind:'inspection'|'rewards'|'wallet'}) {
  const locale=useLocale(), w=words[locale];
  return <main><h1 className="text-3xl font-black mt-6">{w[kind]}</h1><section className="panel">
    {kind==='inspection' && <p>{w.inspectionFee}</p>}<p>{w.unavailable}</p>
  </section><Link href="/" className="pill inline-block mt-5">{w.back}</Link></main>;
}
