/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useLocale } from './site';
export function AgreementStep({onAccept,busy,message}:{onAccept:()=>void;busy:boolean;message:string}){
 const ar=useLocale()==='ar',ref=useRef<HTMLDivElement>(null);
 const [read,setRead]=useState(false),[agree,setAgree]=useState(false);
 return <main className="agreement-step">
  <h1>{ar?'الشروط وسياسة الاسترداد':'Terms and refund policy'}</h1>
  <div className="agreement-scroll" ref={ref} tabIndex={0} onScroll={e=>{
   const el=e.currentTarget;if(el.scrollTop+el.clientHeight>=el.scrollHeight-12)setRead(true);
  }}>
   <h2>{ar?'استخدام السوق':'Using the market'}</h2>
   <p>{ar?'يجب أن تكون بيانات الإعلان دقيقة وأن يملك البائع حق بيع المنتج. يتطلب تقديم مزايدة مباشرة حساباً مسجلاً، ولا يلزم إيداع عربون لمجرد المزايدة.':'Listings must be accurate and sellers must have the right to sell the item. Live bidding requires a registered account; no deposit is required just to place a bid.'}</p>
   <h2>{ar?'التأمين والرسوم':'Escrow and fees'}</h2>
   <p>{ar?'قد يتطلب الشراء الفوري رصيد ضمان متاحاً. يجب عرض المبلغ والرسوم قبل أي دفع. لا تدخل بيانات البنك أو البطاقة إلا في صفحة مزوّد الدفع المعتمد.':'An instant purchase may require available escrow funds. Amounts and fees must be shown before payment. Enter bank or card details only with the authorized payment provider.'}</p>
   <h2>{ar?'الاسترداد':'Refunds'}</h2>
   <p>{ar?'تخضع طلبات الاسترداد لشروط الطلب والحقوق القانونية الإلزامية. لا يسقط إثبات التسليم هذه الحقوق.':'Refund requests follow the order terms and mandatory consumer rights. Handover evidence does not waive those rights.'}</p>
   <h2>{ar?'الخصوصية':'Privacy'}</h2><p>{ar?'تُستخدم بيانات الحساب والإعلانات والطلبات لتشغيل السوق وإدارة المعاملات.':'Account, listing and order data are used to operate the market and manage transactions.'}</p>
   <div className="actions"><Link className="pill" href="/terms">{ar?'الشروط كاملة':'Full terms'}</Link><Link className="pill" href="/refund-policy">{ar?'الاسترداد':'Refund policy'}</Link><Link className="pill" href="/privacy">{ar?'الخصوصية':'Privacy'}</Link></div>
  </div>
  <label><input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)}/> {ar?'قرأت الشروط وأوافق عليها':'I have read and agree to the terms'}</label>
  <button className="primary" disabled={!agree||busy} onClick={onAccept}>{ar?'الموافقة والدخول':'Agree and continue'}</button>
  {message&&<p role="status">{message}</p>}
  {!read&&<button className="pill" onClick={()=>{const el=ref.current;if(el){el.scrollTo({top:el.scrollHeight,behavior:'auto'});setRead(true);}}}>{ar?'انتقل لنهاية الشروط':'Go to end of terms'}</button>}
 </main>;
}
