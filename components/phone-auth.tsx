'use client';
import { useState } from 'react';
import { Smartphone } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { normalizePhone } from '@/lib/phone';
import { useLocale } from './site';
import { queueLegalConsent, clearLegalConsent } from './legal-consent';

export function PhoneAuth({allowSignup=true}:{allowSignup?:boolean}){
 const ar=useLocale()==='ar';
 const [mode,setMode]=useState<'signup'|'signin'>('signup'),[phone,setPhone]=useState('');
 const [code,setCode]=useState(''),[sent,setSent]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function submit(){
  const db=getSupabase(),number=normalizePhone(phone);
  if(!db){setMessage(ar?'خدمة الدخول غير متاحة حالياً.':'Sign-in is unavailable.');return;}
  if(mode==='signup'&&!allowSignup){setMessage(ar?'وافق على الشروط للمتابعة.':'Accept the terms to create an account.');return;}
  if(!number){setMessage(ar?'أدخل رقم هاتف صحيحاً مع رمز الدولة.':'Enter a valid phone number with country code.');return;}
  setBusy(true);setMessage('');
  try{
   const r=sent?await db.auth.verifyOtp({phone:number,token:code.replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-0x660)),type:'sms'}):
    await db.auth.signInWithOtp({phone:number,options:{shouldCreateUser:mode==='signup'}});
   if(r.error)setMessage(ar?'تعذر إتمام الطلب. تحقق من الرقم أو الرمز وحاول مجدداً.':'Unable to complete the request. Check the number or code and try again.');
   else if(!sent){if(mode==='signup')queueLegalConsent();setSent(true);setMessage(ar?'أُرسل رمز التحقق إلى هاتفك.':'A verification code was sent to your phone.');}
  }catch{setMessage(ar?'تعذر الاتصال بخدمة الدخول.':'Unable to reach sign-in service.');}
  finally{setBusy(false);}
 }
 function switchMode(next:'signup'|'signin'){if(next==='signin')clearLegalConsent();setMode(next);setSent(false);setCode('');setMessage('');}
 return <section className="phone-auth">
  <div className="auth-tabs">
   <button className={mode==='signup'?'active':''} aria-pressed={mode==='signup'} onClick={()=>switchMode('signup')}>{ar?'إنشاء حساب':'Create account'}</button>
   <button className={mode==='signin'?'active':''} aria-pressed={mode==='signin'} onClick={()=>switchMode('signin')}>{ar?'لدي حساب':'Sign in'}</button>
  </div>
  <form onSubmit={e=>{e.preventDefault();void submit();}}>
   <label>{ar?'رقم الهاتف':'Phone number'}
    <input className="field" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="+20 1..." required
      disabled={sent} value={phone} onChange={e=>setPhone(e.target.value)}/>
   </label>
   {sent&&<label>{ar?'رمز التحقق':'Verification code'}<input className="field" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={e=>setCode(e.target.value.replace(/[^0-9٠-٩]/g,''))}/></label>}
   <button className="primary" disabled={busy}><Smartphone size={18}/> {sent?(ar?'تحقق وتابع':'Verify and continue'):(ar?'أرسل رمز التحقق':'Send verification code')}</button>
   {sent&&<button type="button" className="pill" onClick={()=>{setSent(false);setCode('');setMessage('');}}>{ar?'تغيير الرقم':'Change number'}</button>}
  </form>
  {message&&<p role="status">{message}</p>}
 </section>;
}
