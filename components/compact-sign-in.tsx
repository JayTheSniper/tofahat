'use client';
import { useState } from 'react';
import { Mail, Smartphone } from 'lucide-react';
import { useLocale } from './site';
import { PasskeyAction } from './passkey-action';
import { PhoneAuth } from './phone-auth';
import { EmailAuth } from './email-auth';
import { SocialSignIn } from './social-sign-in';

// Present the existing sign-in options one at a time.
export function CompactSignIn({consent}:{consent:boolean}){
 const ar=useLocale()==='ar';
 const [method,setMethod]=useState<'phone'|'email'>('phone'),[phoneFallback,setPhoneFallback]=useState(false);
 return <div className="compact-sign-in">
  <PasskeyAction canContinue={consent}/>
  <div className="compact-sign-in-divider"><span>{ar?'أو تابع باستخدام':'Or continue with'}</span></div>
  <div className="compact-sign-in-methods" aria-label={ar?'طريقة الدخول':'Sign-in method'}>
   <button type="button" aria-pressed={method==='phone'} onClick={()=>{setMethod('phone');setPhoneFallback(false);}}>
    <Smartphone size={17}/>{ar?'رقم الهاتف':'Phone number'}
   </button>
   <button type="button" aria-pressed={method==='email'} onClick={()=>setMethod('email')}>
    <Mail size={17}/>{ar?'البريد الإلكتروني':'Email'}
   </button>
  </div>
  {method==='phone'?<PhoneAuth allowSignup={consent} onUseEmail={()=>{setPhoneFallback(true);setMethod('email');}}/>:<div className="compact-email-options">
   {phoneFallback&&<p className="muted" role="status">{ar?'تعذر إرسال رمز الهاتف. يمكنك المتابعة بالبريد أو المحاولة مجدداً.':'Phone code delivery was unavailable. Continue by email or try your phone again.'}</p>}
   <EmailAuth canContinue={consent}/><SocialSignIn canContinue={consent}/>
  </div>}
 </div>;
}
