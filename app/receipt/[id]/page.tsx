import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { CheckCircle2, ShieldCheck, Store } from 'lucide-react';
import { serviceSupabase } from '@/lib/supabase-request';
import { ShareButton } from '@/components/share-button';

export const metadata={title:'Digital warranty receipt | FomoDeal',robots:{index:false,follow:false}};

type Receipt={id:string;store_name_snapshot:string;sku_snapshot:string;title_snapshot:string;quantity:number;unit_price_piasters:number;total_piasters:number;currency:'EGP'|'SAR';created_at:string};

export default function ReceiptPage({params}:{params:Promise<{id:string}>}){
 return <Suspense fallback={<main className="digital-receipt-page"><section className="digital-receipt" role="status">جارٍ تحميل الإيصال…</section></main>}><Receipt params={params}/></Suspense>;
}

async function Receipt({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))notFound();
 const db=serviceSupabase();
 if(!db)return <main className="digital-receipt-page"><section className="digital-receipt"><h1>الإيصال غير متاح حالياً</h1><Link className="secondary" href="/">العودة إلى فوموديل</Link></section></main>;
 const {data,error}=await db.from('merchant_pos_sales')
  .select('id,store_name_snapshot,sku_snapshot,title_snapshot,quantity,unit_price_piasters,total_piasters,currency,created_at')
  .eq('id',id).maybeSingle();
 if(error||!data)notFound();
 const receipt=data as unknown as Receipt;
 const money=(amount:number)=>new Intl.NumberFormat('ar-EG',{style:'currency',currency:receipt.currency,maximumFractionDigits:2}).format(amount/100);
 return <main className="digital-receipt-page">
  <article className="digital-receipt">
   <div className="digital-receipt-brand"><span className="merchant-icon"><Store size={20}/></span><div><p className="eyebrow">FOMODEAL · MERCHANT OS</p><h1>إيصال ضمان رقمي</h1></div></div>
   <div className="digital-receipt-confirm"><CheckCircle2 size={19}/><span>تم تسجيل عملية البيع لدى المتجر</span></div>
   <section className="digital-receipt-store"><p className="eyebrow">المتجر</p><h2>{receipt.store_name_snapshot}</h2></section>
   <section className="digital-receipt-item"><p className="eyebrow">المنتج</p><h2>{receipt.title_snapshot}</h2><p className="muted" dir="ltr">SKU: {receipt.sku_snapshot}</p>
    <dl><div><dt>الكمية</dt><dd>{receipt.quantity}</dd></div><div><dt>سعر الوحدة</dt><dd>{money(receipt.unit_price_piasters)}</dd></div><div><dt>الإجمالي</dt><dd>{money(receipt.total_piasters)}</dd></div><div><dt>تاريخ التسجيل</dt><dd>{new Date(receipt.created_at).toLocaleString('ar-EG')}</dd></div></dl>
   </section>
   <p className="digital-receipt-policy"><ShieldCheck size={17}/> هذا سجل بيع وضمان لدى المتجر. تطبّق شروط الضمان والإرجاع المعروضة من المتجر، وتبقى حقوق المستهلك النظامية محفوظة.</p>
   <ShareButton path={'/receipt/'+encodeURIComponent(id)} title={`إيصال فوموديل · ${receipt.store_name_snapshot}`} shareText="شارك إيصال الضمان الرقمي على فوموديل" />
   <Link className="primary" href="/market">تصفّح السوق</Link>
  </article>
 </main>;
}
