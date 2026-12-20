'use client';
import { useEffect, useState } from 'react';
import type { Provider } from '@supabase/supabase-js';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { queueLegalConsent } from './legal-consent';
type Option={id:Provider;label:string;setting?:string};
const options:Option[]=[
 {id:'facebook',label:'Facebook',setting:'facebook'},
 {id:'x',label:'X',setting:'twitter'},
 {id:'google',label:'Google',setting:'google'},
 {id:'apple',label:'Apple',setting:'apple'},
 {id:'custom:snapchat',label:'Snapchat'},
 {id:'custom:instagram',label:'Instagram'},
 {id:'custom:tiktok',label:'TikTok'},
];
export function SocialSignIn({canContinue=true}:{canContinue?:boolean}){
 const locale=useLocale(),ar=locale==='ar';
 const [available,setAvailable]=useState<Option[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if(!url||!key)return;
  let active=true;
  const configured=(process.env.NEXT_PUBLIC_TOFAHAT_CUSTOM_AUTH_PROVIDERS||'').split(',').map(x=>x.trim());
  void fetch(url+'/auth/v1/settings',{headers:{apikey:key}}).then(r=>r.ok?r.json():null).then(data=>{
   if(!active)return;
   const external=(data?.external||{}) as Record<string,boolean>;
   setAvailable(options.filter(o=>o.setting?external[o.setting]===true:configured.includes(o.id)));
  }).catch(()=>{});
  return ()=>{active=false;};
 },[]);
 async function signIn(provider:Provider){
  const db=getSupabase();if(!db)return;
  if(!canContinue){setError(ar?'وافق على الشروط للمتابعة.':'Accept the terms to continue.');return;}
  setBusy(true);setError('');
  queueLegalConsent();
  try{
   const r=await db.auth.signInWithOAuth({provider,options:{redirectTo:window.location.origin+window.location.pathname}});
   if(r.error)setError(ar?'تعذر تسجيل الدخول.':'Sign-in could not be started.');
  }finally{setBusy(false);}
 }
 return <section className="social-signin">
  {available.length ? <>
    <p className="muted">{ar?'تسجيل الدخول باستخدام':'Continue with'}</p>
    <div className="social-options">{available.map(o=><button key={o.id} className="secondary" disabled={busy||!canContinue} onClick={()=>void signIn(o.id)}>{o.label}</button>)}</div>
  </> : <p className="muted">{ar?'يمكنك الدخول بالبريد الإلكتروني. خيارات الدخول الاجتماعي تنتظر إعداد مزوّديها.':'Use email to sign in. Social providers are awaiting configuration.'}</p>}
  {error&&<p role="alert">{error}</p>}
 </section>;
}
