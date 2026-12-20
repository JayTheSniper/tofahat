'use client';
import { useState } from 'react';
import { Fingerprint } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
export function PasskeyAction({register=false,onSuccess}:{register?:boolean;onSuccess?:()=>void}){
 const ar=useLocale()==='ar',[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function run(){
  const db=getSupabase();if(!db){setMessage(ar?'الخدمة غير متاحة.':'Service unavailable.');return;}
  setBusy(true);setMessage('');
  try{
   const r=register?await db.auth.registerPasskey():await db.auth.signInWithPasskey();
   if(r.error)setMessage(ar?'تعذر استخدام مفتاح المرور. استخدم البريد أو جرّب لاحقاً.':'Passkey unavailable. Use email or try again.');
   else {setMessage(register?(ar?'تمت إضافة مفتاح المرور.':'Passkey added.'):'');onSuccess?.();}
  }catch{setMessage(ar?'تعذر استخدام مفتاح المرور.':'Passkey unavailable.');}
  finally{setBusy(false);}
 }
 return <div><button className="secondary" disabled={busy} onClick={()=>void run()}><Fingerprint size={18}/> {register?(ar?'إضافة مفتاح مرور':'Add passkey'):(ar?'الدخول بمفتاح المرور':'Sign in with passkey')}</button>{message&&<p role="status">{message}</p>}</div>;
}
