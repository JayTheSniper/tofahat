'use client';
import { useId, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { normalizePhone } from '@/lib/phone';
import { useLocale } from './site';
import { queueLegalConsent, clearLegalConsent } from './legal-consent';

export function PhoneAuth({allowSignup=true,onUseEmail}:{allowSignup?:boolean;onUseEmail?:()=>void}){
 const ar=useLocale()==='ar';
 const phoneId=useId();
 const [countryCode,setCountryCode]=useState('+20');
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
   if(r.error){setMessage(ar?'تعذر إتمام الطلب. تحقق من الرقم أو الرمز وحاول مجدداً.':'Unable to complete the request. Check the number or code and try again.');if(!sent)onUseEmail?.();}
   else if(!sent){if(mode==='signup')queueLegalConsent();setSent(true);setMessage(ar?'أُرسل رمز التحقق إلى هاتفك.':'A verification code was sent to your phone.');}
  }catch{setMessage(ar?'تعذر الاتصال بخدمة الدخول.':'Unable to reach sign-in service.');if(!sent)onUseEmail?.();}
  finally{setBusy(false);}
 }
 function switchMode(next:'signup'|'signin'){if(next==='signin')clearLegalConsent();setMode(next);setSent(false);setCode('');setMessage('');}
 return <section className="phone-auth">
  <div className="auth-tabs">
   <button className={mode==='signup'?'active':''} aria-pressed={mode==='signup'} onClick={()=>switchMode('signup')}>{ar?'إنشاء حساب':'Create account'}</button>
   <button className={mode==='signin'?'active':''} aria-pressed={mode==='signin'} onClick={()=>switchMode('signin')}>{ar?'لدي حساب':'Sign in'}</button>
  </div>
  <form onSubmit={e=>{e.preventDefault();void submit();}}>
   <div className="phone-number-field"><label htmlFor={phoneId}>{ar?'رقم الهاتف (واتساب)':'Phone / WhatsApp number'}</label>
    <span className="phone-number-row" dir="ltr">
     <select className="field phone-country-code" aria-label={ar?'رمز الدولة':'Country code'} disabled={sent} value={countryCode}
      onChange={e=>{const next=e.target.value;setPhone(next+(phone.startsWith(countryCode)?phone.slice(countryCode.length):phone));setCountryCode(next);}}>
      <option value="+20">🇪🇬 +20</option><option value="+966">🇸🇦 +966</option><option value="+971">🇦🇪 +971</option>
     </select>
     <input id={phoneId} className="field" type="tel" inputMode="tel" autoComplete="tel-national" dir="ltr" placeholder={countryCode==='+20'?'10X XXX XXXX':'5X XXX XXXX'} required
      disabled={sent} value={phone.startsWith(countryCode)?phone.slice(countryCode.length):phone}
      onChange={e=>{
       let local=e.target.value.trim();
       if(local.startsWith(countryCode))local=local.slice(countryCode.length);
       else if(local.startsWith('00'+countryCode.slice(1)))local=local.slice(countryCode.length+1);
       setPhone(countryCode+local.replace(/[^0-9٠-٩\s()-]/g,'').replace(/^\s*[0٠]/,''));
      }}/>
    </span>
    <small className="phone-format-help">{ar?'اكتب الرقم دون الصفر الأول. تصل الشفرة عبر خدمة التحقق المتاحة.':'Enter the local number without its leading zero. Code delivery uses the available verification service.'}</small>
   </div>
   {sent&&<label>{ar?'رمز التحقق':'Verification code'}<input className="field" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={e=>setCode(e.target.value.replace(/[^0-9٠-٩]/g,''))}/></label>}
   <button className="primary" disabled={busy}><Smartphone size={18}/> {sent?(ar?'تحقق وتابع':'Verify and continue'):(ar?'أرسل رمز التحقق':'Send verification code')}</button>
   {sent&&<button type="button" className="pill" onClick={()=>{setSent(false);setCode('');setMessage('');}}>{ar?'تغيير الرقم':'Change number'}</button>}
  </form>
  {message&&<div role="status" className="phone-status">
   {onUseEmail?(sent?(ar?'أدخل الرمز الذي وصل إلى هاتفك.':'Enter the code sent to your phone.'):(ar?'تعذر إرسال الرمز. تحقق من الرقم أو تابع بالبريد.':'Could not send the code. Check the number or use email.')):message}
   {onUseEmail&&<button type="button" className="pill" onClick={onUseEmail}>{ar?'تابع بالبريد الإلكتروني':'Continue with email'}</button>}
  </div>}
 </section>;
}
