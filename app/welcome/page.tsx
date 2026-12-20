'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale } from '@/components/site';
import { SocialSignIn } from '@/components/social-sign-in';
import { getSupabase } from '@/lib/supabase';
export default function Welcome(){
 const ar=useLocale()==='ar',router=useRouter();
 const [signed,setSigned]=useState(false),[email,setEmail]=useState(''),[code,setCode]=useState(''),[sent,setSent]=useState(false);
 const [agree,setAgree]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  void db.auth.getSession().then(({data})=>setSigned(!!data.session));
  const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>setSigned(!!session));
  return ()=>subscription.unsubscribe();
 },[]);
 async function login(){
  const db=getSupabase();if(!db)return;setBusy(true);
  try{
   const r=sent?await db.auth.verifyOtp({email,token:code,type:'email'}):await db.auth.signInWithOtp({email});
   if(r.error)setMessage(ar?'تعذر تسجيل الدخول.':'Sign-in failed.');
   else {if(!sent){setSent(true);setMessage(ar?'أدخل رمز البريد.':'Enter your email code.');}else setMessage('');}
  }finally{setBusy(false);}
 }
 async function enter(){
  const db=getSupabase();if(!db||!agree)return;setBusy(true);
  try{
   const r=await db.rpc('accept_tofahat_terms_v1');
   if(r.error)setMessage(ar?'تعذر حفظ الموافقة.':'Could not save agreement.');
   else router.replace('/auctions');
  }finally{setBusy(false);}
 }
 return <main className="panel grid gap-3"><h1 className="text-2xl font-black">{ar?'أهلاً بك في تفاحات':'Welcome to Tofahat'}</h1>
 {!signed?<><SocialSignIn/><input className="field" type="email" placeholder={ar?'البريد الإلكتروني':'Email'} value={email} onChange={e=>setEmail(e.target.value)}/>
 {sent&&<input className="field" placeholder={ar?'رمز التحقق':'Verification code'} value={code} onChange={e=>setCode(e.target.value)}/>}
 <button className="primary" disabled={busy||!email||(sent&&!code)} onClick={()=>void login()}>{sent?(ar?'تحقق':'Verify'):(ar?'أرسل الرمز':'Send code')}</button></>:
 <><p><Link className="underline" href="/terms">{ar?'شروط الاستخدام':'Terms of use'}</Link> · <Link className="underline" href="/refund-policy">{ar?'سياسة الاسترداد':'Refund policy'}</Link></p>
 <label><input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)}/> {ar?'قرأت شروط الاستخدام وسياسة الاسترداد وأوافق عليهما.':'I have read and agree to the terms and refund policy.'}</label>
 <button className="primary" disabled={!agree||busy} onClick={()=>void enter()}>{ar?'الدخول إلى المزاد':'Enter auctions'}</button></>}
 {message&&<p role="status">{message}</p>}</main>;
}
