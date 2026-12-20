'use client';
import Link from 'next/link';
import { useLocale } from './site';
export const LEGAL_CONSENT_VERSION='fomodeal-terms-privacy-refunds-v1';
export const LEGAL_CONSENT_PENDING_KEY='fomodeal-pending-legal-consent';
export function LegalConsent({checked,onChange}:{checked:boolean;onChange:(value:boolean)=>void}){
 const ar=useLocale()==='ar';
 return <label className="signup-consent">
  <input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/>
  <span>
   <span>{ar?'أوافق على':'I agree to'} <Link href="/terms">{ar?'الشروط':'Terms'}</Link>، <Link href="/privacy">{ar?'الخصوصية':'Privacy'}</Link>، <Link href="/refund-policy">{ar?'سياسة الاسترجاع':'Refunds'}</Link>.</span>
   <small dir="auto">{ar?'يسجل تأكيد QR الاستلام ولا يلغي الحقوق القانونية الإلزامية.':'QR handover records receipt and does not waive mandatory legal rights.'}</small>
  </span>
 </label>;
}
export function queueLegalConsent(){
 try{sessionStorage.setItem(LEGAL_CONSENT_PENDING_KEY,LEGAL_CONSENT_VERSION);}catch{}
}
export function clearLegalConsent(){
 try{sessionStorage.removeItem(LEGAL_CONSENT_PENDING_KEY);}catch{}
}
