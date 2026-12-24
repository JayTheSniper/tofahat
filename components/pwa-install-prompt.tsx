'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, BellRing, X } from 'lucide-react';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { readInterestSignals } from '@/lib/interest-signals';

type InstallPromptEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>};
const iosStore=process.env.NEXT_PUBLIC_FOMODEAL_IOS_STORE_URL?.trim()||'';
const androidStore=process.env.NEXT_PUBLIC_FOMODEAL_ANDROID_STORE_URL?.trim()||'';

export function PwaInstallPrompt(){
 const ar=useLocale()==='ar',dialog=useRef<HTMLDialogElement>(null);
 const [platform,setPlatform]=useState<'ios'|'android'|'other'>('other');
 const [installed,setInstalled]=useState(false);
 const [installEvent,setInstallEvent]=useState<InstallPromptEvent|null>(null);
 const [alertStatus,setAlertStatus]=useState(''),[pillHidden,setPillHidden]=useState(false);
 useEffect(()=>{
  if('serviceWorker' in navigator)void navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(()=>{});
  function onPrompt(event:Event){event.preventDefault();setInstallEvent(event as InstallPromptEvent);}
  function onInstalled(){setInstalled(true);setInstallEvent(null);setTimeout(()=>dialog.current?.showModal(),350);}
  function open(){
   const ua=navigator.userAgent;
   const ios=/iphone|ipad|ipod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
   setPlatform(ios?'ios':/android/i.test(ua)?'android':'other');
   setInstalled(window.matchMedia('(display-mode: standalone)').matches||('standalone' in navigator&&(navigator as Navigator&{standalone?:boolean}).standalone===true));
   dialog.current?.showModal();
  }
  function postSignup(){sessionStorage.setItem('fomodeal-post-signup-install','1');open();}
  if(sessionStorage.getItem('fomodeal-post-signup-install')==='1'){sessionStorage.removeItem('fomodeal-post-signup-install');open();}
  window.addEventListener('beforeinstallprompt',onPrompt);
  window.addEventListener('appinstalled',onInstalled);
  window.addEventListener('fomodeal-install',open);
  window.addEventListener('fomodeal-signup-complete',postSignup);
  return ()=>{window.removeEventListener('beforeinstallprompt',onPrompt);window.removeEventListener('appinstalled',onInstalled);window.removeEventListener('fomodeal-install',open);window.removeEventListener('fomodeal-signup-complete',postSignup);};
 },[]);
 async function install(){
  if(!installEvent)return;
  try{await installEvent.prompt();await installEvent.userChoice;}catch{}
  finally{setInstallEvent(null);dialog.current?.close();}
 }
 async function enableAlerts(){
  const publicKey=process.env.NEXT_PUBLIC_FOMO_VAPID_PUBLIC_KEY;
  if(!('Notification' in window)||!('serviceWorker' in navigator)||!('PushManager' in window)||!publicKey){setAlertStatus(ar?'التنبيهات عند إغلاق التطبيق لم تُجهّز على الخادم بعد. يمكنك اختيار اهتماماتك الآن.':'Background alerts are not configured on the server yet. You can choose your interests now.');return;}
  const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
  if(permission!=='granted'){setAlertStatus(ar?'لم يتم السماح بالإشعارات. يمكنك تغيير ذلك من إعدادات الجهاز.':'Notifications were not allowed. You can change this in device settings.');return;}
  try{
   const registration=await navigator.serviceWorker.ready;
   const applicationServerKey=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
   const subscription=await registration.pushManager.getSubscription()||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
   const raw=localStorage.getItem('tofahat-market-preferences'),prefs=raw?JSON.parse(raw):{};
   localStorage.setItem('tofahat-market-preferences',JSON.stringify({...prefs,alerts:true}));
   const db=getSupabase(),{data:{session}}=db?await db.auth.getSession():{data:{session:null}};
   const saved=await fetch('/api/notifications/subscribe',{method:'POST',headers:{'Content-Type':'application/json',...(session?{Authorization:'Bearer '+session.access_token}:{})},body:JSON.stringify({subscription:subscription.toJSON(),preferences:{...prefs,alerts:true,signals:readInterestSignals()}})});
   if(!saved.ok)throw Error();
   setAlertStatus(ar?'تم تفعيل تنبيهات السوق حسب اهتماماتك.':'Market alerts are enabled for your interests.');
  }catch{setAlertStatus(ar?'تعذر حفظ الاشتراك. حاول مجدداً.':'Could not save your subscription. Please try again.');}
 }
 const nativeUrl=platform==='ios'?iosStore:platform==='android'?androidStore:'';
 return <>{!pillHidden&&<div className="smart-install-banner"><button className="smart-install-pill" type="button" onClick={()=>window.dispatchEvent(new Event('fomodeal-install'))}><ArrowDownToLine size={16}/>{ar?'نزّل تطبيق فوموديل':'Get FomoDeal'}</button><button className="smart-install-dismiss" type="button" onClick={()=>setPillHidden(true)} aria-label={ar?'إخفاء':'Dismiss'}><X size={15}/></button></div>}<dialog ref={dialog} className="action-sheet install-sheet" onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
  <div className="sheet-inner">
   <div className="sheet-header"><strong>{ar?'تطبيق فوموديل':'Get FomoDeal'}</strong>
    <button type="button" className="pill" onClick={()=>dialog.current?.close()} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button></div>
   <p className="install-alert-value"><BellRing size={17}/>{ar?'ثبّت تطبيق فوموديل على جهازك الآن لتصلك تنبيهات الأسواق التي تتابعها.':'Install FomoDeal to get alerts when markets you follow start.'}</p>
   <button className="secondary" type="button" onClick={()=>void enableAlerts()}><BellRing size={17}/>{ar?'تفعيل تنبيهات السوق':'Enable market alerts'}</button>
   {alertStatus&&<p className="muted" role="status">{alertStatus}</p>}
   {installed?<p>{ar?'التطبيق مثبت على هذا الجهاز.':'FomoDeal is installed on this device.'}</p>:nativeUrl?
    <a className="primary install-store-link" href={nativeUrl}><ArrowDownToLine size={18}/>{platform==='ios'?'App Store':'Google Play'}</a>:<>
     {platform==='other'&&iosStore&&<a className="secondary install-store-link" href={iosStore}>App Store</a>}
     {platform==='other'&&androidStore&&<a className="secondary install-store-link" href={androidStore}>Google Play</a>}
     {installEvent?<button type="button" className="primary" onClick={()=>void install()}>{ar?'ثبّت تطبيق الويب':'Install web app'}</button>:
      <p className="muted">{platform==='ios'?(ar?"اضغط على زر المشاركة ⬆️ ثم اختر «إضافة إلى الشاشة الرئيسية» لتفعيل التنبيهات الفورية.":'Tap Share ⬆️, then choose “Add to Home Screen” to enable alerts.'):
       (ar?'افتح قائمة المتصفح واختر تثبيت التطبيق أو الإضافة إلى الشاشة الرئيسية إن توفر الخيار.':'Open your browser menu and choose Install app or Add to Home Screen if available.')}</p>}
    </>}
  </div>
 </dialog></>;
}
