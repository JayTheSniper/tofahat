'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Copy, RefreshCw, Share2, Wallet } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { money } from '@/lib/market';

type Summary={referral_code:string;tier:'certified'|'gold'|'diamond';valid_until:string;cash_piasters:number;credit_piasters:number;referrals:number};
export function PartnerHub(){
 const locale=useLocale(),ar=locale==='ar';
 const [summary,setSummary]=useState<Summary|null>(null),[signedIn,setSignedIn]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const refresh=useCallback(async()=>{
  const db=getSupabase();if(!db){setMessage(ar?'الخدمة غير متاحة الآن.':'Partner service is unavailable.');return;}
  setBusy(true);const {data:{session}}=await db.auth.getSession();setSignedIn(!!session);
  if(!session){setSummary(null);setBusy(false);return;}
  const result=await db.rpc('partner_wallet_summary_v1');
  if(result.error){setMessage(ar?'تعذر تحميل ملخص الشركاء.':'Could not load partner summary.');setSummary(null);}
  else{setSummary(result.data as Summary);setMessage('');}
  setBusy(false);
 },[ar]);
 useEffect(()=>{queueMicrotask(()=>void refresh());const db=getSupabase();if(!db)return;const {data:{subscription}}=db.auth.onAuthStateChange(()=>void refresh());return()=>subscription.unsubscribe();},[refresh]);
 const shareUrl=summary?`https://fomodeal.com/?ref=${encodeURIComponent(summary.referral_code)}`:'';
 async function share(){
  if(!shareUrl)return;
  try{if(navigator.share)await navigator.share({title:'FomoDeal',url:shareUrl});else{await navigator.clipboard.writeText(shareUrl);setMessage(ar?'تم نسخ رابط الإحالة.':'Referral link copied.');}}
  catch{setMessage(ar?'تعذرت المشاركة.':'Sharing was cancelled or unavailable.');}
 }
 async function copy(){try{await navigator.clipboard.writeText(shareUrl);setMessage(ar?'تم نسخ الرابط.':'Link copied.');}catch{setMessage(ar?'تعذر النسخ.':'Could not copy the link.');}}
 return <main className="partner-page">
  <header className="page-heading"><span className="merchant-icon"><Wallet size={22}/></span><div><p className="eyebrow">{ar?'شركاء فومو':'FOMODEAL PARTNERS'}</p><h1>{ar?'شارك واكسب مع فومو':'Share FomoDeal'}</h1></div></header>
  <p className="muted">{ar?'تُسجّل العمولة بعد اكتمال الدفع وتأكيد التسليم. الرصيد النقدي ورصيد فومو منفصلان، ورصيد فومو صالح ٦٠ يوماً.':'Commissions post after paid orders have a verified handover. Cash and Fomo credits are tracked separately; credits expire after 60 days.'}</p>
  {!signedIn&&<section className="panel"><h2>{ar?'سجّل الدخول لعرض محفظتك':'Sign in to view your partner wallet'}</h2><Link className="primary" href="/account">{ar?'فتح الحساب':'Open account'}</Link></section>}
  {signedIn&&<>
   {summary&&<>
    <section className="panel partner-balance-grid">
     <article><span>{ar?'الرصيد النقدي':'Cash balance'}</span><strong>{money(summary.cash_piasters,locale)}</strong></article>
     <article><span>{ar?'رصيد فومو · صالح ٦٠ يوماً':'Fomo credits · 60 days'}</span><strong>{money(summary.credit_piasters,locale)}</strong></article>
     <article><span>{ar?'الإحالات':'Referrals'}</span><strong>{summary.referrals}</strong></article>
    </section>
    <section className="panel partner-share">
     <div><p className="eyebrow">{ar?'مستوى الشريك':'PARTNER TIER'}</p><h2>{summary.tier==='diamond'?(ar?'ماسي':'Diamond'):summary.tier==='gold'?(ar?'ذهبي':'Gold'):(ar?'معتمد':'Certified')}</h2><p className="muted">{ar?'صالح حتى':'Valid until'} {new Date(summary.valid_until).toLocaleDateString(ar?'ar-EG':'en-US')}</p></div>
     <label>{ar?'رمز إحالتك':'Your referral code'}<input className="field" readOnly dir="ltr" value={summary.referral_code}/></label>
     <div className="actions"><button className="primary" onClick={()=>void share()}><Share2 size={17}/>{ar?'مشاركة الرابط':'Share link'}</button><button className="secondary" onClick={()=>void copy()}><Copy size={17}/>{ar?'نسخ':'Copy'}</button></div>
    </section>
   </>}
   {busy&&!summary&&<p role="status">{ar?'جار التحميل…':'Loading…'}</p>}
   <button className="secondary" disabled={busy} onClick={()=>void refresh()}><RefreshCw size={16}/>{ar?'تحديث المحفظة':'Refresh wallet'}</button>
  </>}
  {message&&<p className="panel" role="status">{message}</p>}
 </main>;
}
