/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
'use client';
import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { PasskeyAction } from './passkey-action';
import { SocialSignIn } from './social-sign-in';
import { PhoneAuth } from './phone-auth';
import { AgreementStep } from './agreement-step';
import { EmailAuth } from './email-auth';
import Link from 'next/link';
export function MarketEntry({children}:{children:React.ReactNode}){
 const ar=useLocale()==='ar';
 const [signed,setSigned]=useState<boolean|null>(null);
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [accepted,setAccepted]=useState<boolean|null>(null);
 const [consent,setConsent]=useState(false);
 useEffect(()=>{
  const db=getSupabase();if(!db){queueMicrotask(()=>setSigned(false));return;}
  void db.auth.getSession().then(({data})=>setSigned(!!data.session));
  const {data:{subscription}}=db.auth.onAuthStateChange((_e,session)=>setSigned(!!session));
  return ()=>subscription.unsubscribe();
 },[]);
 async function accept(){
  const db=getSupabase();if(!db)return;setBusy(true);
  try{const r=await db.rpc('accept_tofahat_terms_v1');if(r.error)setMessage(ar?'تعذر حفظ الموافقة.':'Unable to save agreement.');else setAccepted(true);}
  finally{setBusy(false);}
 }
 useEffect(()=>{
  if(!signed)return;
  const db=getSupabase();if(!db)return;
  let active=true;
  void db.rpc('has_tofahat_agreement_v1').then(({data})=>{if(active)setAccepted(data===true);});
  return ()=>{active=false;};
 },[signed]);
 if(signed===null)return <main aria-busy="true"/>;
 if(signed&&accepted===null)return <main aria-busy="true"/>;
 if(signed&&accepted)return <>{children}</>;
 if(signed)return <AgreementStep busy={busy} message={message} onAccept={()=>void accept()}/>;
 return <main className="market-entry"><h1>{ar?'أهلاً، أنا فومو':'Hi, I’m Fomo'}</h1>
  <p className="market-entry-welcome">{ar?'كيف أساعدك؟ سجّل دخولك للمتابعة إلى المزاد.':'How can I help? Sign in to continue to the auction.'}</p>
  <label className="entry-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>
   <span>{ar?'أوافق على الشروط وسياسة الاسترداد. تسري قواعد البيع والتسليم بعد تأكيد الاستلام وفق السياسات والقوانين المعمول بها.':'I agree to the terms and refund policy. Sale and handover rules apply after confirmed receipt, subject to policy and applicable law.'}
    <span><Link href="/terms" target="_blank">{ar?'الشروط':'Terms'}</Link> · <Link href="/refund-policy" target="_blank">{ar?'الاسترداد':'Refund policy'}</Link></span>
   </span>
  </label>
  <div className="entry-auth-options"><SocialSignIn canContinue={consent}/><PhoneAuth allowSignup={consent}/><EmailAuth canContinue={consent}/><PasskeyAction canContinue={consent}/></div>
  {message&&<p role="status">{message}</p>}
 </main>;
}
