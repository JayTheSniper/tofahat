/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
'use client';
import { useState } from 'react';
import { Mail } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { clearLegalConsent, queueLegalConsent } from './legal-consent';

export function EmailAuth({canContinue=true}:{canContinue?:boolean}){
 const ar=useLocale()==='ar';
 const [email,setEmail]=useState(''),[code,setCode]=useState(''),[sent,setSent]=useState(false);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function submit(){
  const db=getSupabase();
  if(!db){setMessage(ar?'خدمة الدخول غير متاحة حالياً.':'Sign-in is unavailable.');return;}
  if(!canContinue){setMessage(ar?'وافق على الشروط للمتابعة.':'Accept the terms to continue.');return;}
  setBusy(true);setMessage('');
  try{
   const result=sent?await db.auth.verifyOtp({email:email.trim(),token:code.trim(),type:'email'}):
    await db.auth.signInWithOtp({email:email.trim(),options:{shouldCreateUser:true}});
   if(result.error)setMessage(ar?'تعذر إتمام الطلب. تحقق من البريد أو الرمز.':'Unable to complete sign-in. Check the email or code.');
   else if(!sent){queueLegalConsent();setSent(true);setMessage(ar?'أُرسل رمز الدخول إلى بريدك.':'A sign-in code was sent to your email.');}
  }catch{setMessage(ar?'تعذر الاتصال بخدمة الدخول.':'Unable to reach sign-in service.');}
  finally{setBusy(false);}
 }
 function changeEmail(){clearLegalConsent();setSent(false);setCode('');setMessage('');}
 return <form className="email-auth" onSubmit={e=>{e.preventDefault();void submit();}}>
  <label>{ar?'البريد الإلكتروني':'Email'}<input className="field" type="email" autoComplete="email" required disabled={sent}
   value={email} onChange={e=>setEmail(e.target.value)}/></label>
  {sent&&<label>{ar?'رمز الدخول':'Sign-in code'}<input className="field" inputMode="numeric" autoComplete="one-time-code" required
   value={code} onChange={e=>setCode(e.target.value.replace(/\s/g,''))}/></label>}
  <button className="secondary email-auth-submit" disabled={busy}><Mail size={18}/>{sent?(ar?'تحقق وتابع':'Verify and continue'):(ar?'تابع بالبريد الإلكتروني':'Continue with Email')}</button>
  {sent&&<button type="button" className="pill email-auth-change" onClick={changeEmail}>{ar?'تغيير البريد':'Change email'}</button>}
  {message&&<p role="status">{message}</p>}
 </form>;
}
