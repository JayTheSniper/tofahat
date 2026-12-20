'use client';
import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { SocialSignIn } from './social-sign-in';
import { PasskeyAction } from './passkey-action';
import Link from 'next/link';
export function MarketEntry({children}:{children:React.ReactNode}){
 const ar=useLocale()==='ar';
 const [signed,setSigned]=useState<boolean|null>(null),[email,setEmail]=useState(''),[code,setCode]=useState(''),[sent,setSent]=useState(false);
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[agree,setAgree]=useState(false);
 const [accepted,setAccepted]=useState<boolean|null>(null);
 useEffect(()=>{
  const db=getSupabase();if(!db){queueMicrotask(()=>setSigned(false));return;}
  void db.auth.getSession().then(({data})=>setSigned(!!data.session));
  const {data:{subscription}}=db.auth.onAuthStateChange((_e,session)=>setSigned(!!session));
  return ()=>subscription.unsubscribe();
 },[]);
 async function login(){
  const db=getSupabase();if(!db)return;setBusy(true);
  try{
   const r=sent?await db.auth.verifyOtp({email,token:code,type:'email'}):await db.auth.signInWithOtp({email});
   if(r.error)setMessage(ar?'تعذر الدخول.':'Unable to sign in.');
   else if(!sent){setSent(true);setMessage(ar?'أرسلنا رمزاً إلى بريدك.':'Check your email for the code.');}
  }finally{setBusy(false);}
 }
 async function accept(){
  const db=getSupabase();if(!db||!agree)return;setBusy(true);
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
 if(signed)return <><div className="entry-agreement"><label><input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)}/> {ar?'أوافق على':'I agree to the'} <Link href="/terms">{ar?'الشروط':'terms'}</Link> · <Link href="/refund-policy">{ar?'سياسة الاسترداد':'refund policy'}</Link></label>
 <button className="pill" disabled={!agree||busy} onClick={()=>void accept()}>{ar?'حفظ الموافقة':'Save agreement'}</button></div>{message&&<p role="status">{message}</p>}</>;
 return <main className="market-entry"><h1>{ar?'الدخول إلى تفاحات':'Enter Tofahat'}</h1>
  <PasskeyAction onSuccess={()=>setSigned(true)}/><SocialSignIn/>
  <form onSubmit={e=>{e.preventDefault();void login();}}>
   <input className="field" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder={ar?'البريد الإلكتروني':'Email'}/>
   {sent&&<input className="field" autoComplete="one-time-code" required value={code} onChange={e=>setCode(e.target.value)} placeholder={ar?'رمز التحقق':'Verification code'}/>}
   <button className="primary" disabled={busy}>{sent?(ar?'تحقق':'Verify'):(ar?'متابعة بالبريد':'Continue with email')}</button>
  </form>
  {message&&<p role="status">{message}</p>}
 </main>;
}
