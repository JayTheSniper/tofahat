'use client';
import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { PasskeyAction } from './passkey-action';
import { SocialSignIn } from './social-sign-in';
import { PhoneAuth } from './phone-auth';
import { AgreementStep } from './agreement-step';
export function MarketEntry({children}:{children:React.ReactNode}){
 const ar=useLocale()==='ar';
 const [signed,setSigned]=useState<boolean|null>(null);
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [accepted,setAccepted]=useState<boolean|null>(null);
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
 return <main id="fomo-entry" className="market-entry"><h1>{ar?'ادخل إلى فومو ديل':'Enter Fomo Deal'}</h1>
  <PhoneAuth/><PasskeyAction/><SocialSignIn/>
  {message&&<p role="status">{message}</p>}
 </main>;
}
