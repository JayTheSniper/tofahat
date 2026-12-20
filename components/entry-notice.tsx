'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useLocale } from './site';
export function EntryNotice(){
 const ar=useLocale()==='ar',ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  if(!localStorage.getItem('tofahat-entry-notice-v1')) ref.current?.showModal();
 },[]);
 function close(){localStorage.setItem('tofahat-entry-notice-v1','seen');ref.current?.close();}
 return <dialog ref={ref} className="entry-notice" onCancel={close}>
  <h2>{ar?'قبل استخدام فومو ديل':'Before using Fomo Deal'}</h2>
  <p>{ar?'اطّلع على شروط الاستخدام وسياسة الاسترداد. تُعرض الأجهزة المعتمدة للبيع بعد مراجعة الفحص. تبقى حقوق المستهلك القانونية سارية.':'Review the terms and refund policy. Devices are offered for sale after certification review. Statutory consumer rights remain in force.'}</p>
  <div className="actions"><Link href="/terms" className="secondary" onClick={close}>{ar?'الشروط':'Terms'}</Link><Link href="/refund-policy" className="secondary" onClick={close}>{ar?'الاسترداد':'Refund policy'}</Link></div>
  <button className="primary" onClick={close}>{ar?'متابعة':'Continue'}</button>
 </dialog>;
}
