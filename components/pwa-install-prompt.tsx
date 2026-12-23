'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowDownToLine, X } from 'lucide-react';
import { useLocale } from './site';

type InstallPromptEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>};
const iosStore=process.env.NEXT_PUBLIC_FOMODEAL_IOS_STORE_URL?.trim()||'';
const androidStore=process.env.NEXT_PUBLIC_FOMODEAL_ANDROID_STORE_URL?.trim()||'';

export function PwaInstallPrompt(){
 const ar=useLocale()==='ar',dialog=useRef<HTMLDialogElement>(null);
 const [platform,setPlatform]=useState<'ios'|'android'|'other'>('other');
 const [installed,setInstalled]=useState(false);
 const [installEvent,setInstallEvent]=useState<InstallPromptEvent|null>(null);
 useEffect(()=>{
  if('serviceWorker' in navigator)void navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(()=>{});
  function onPrompt(event:Event){event.preventDefault();setInstallEvent(event as InstallPromptEvent);}
  function onInstalled(){setInstalled(true);setInstallEvent(null);dialog.current?.close();}
  function open(){
   const ua=navigator.userAgent;
   const ios=/iphone|ipad|ipod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
   setPlatform(ios?'ios':/android/i.test(ua)?'android':'other');
   setInstalled(window.matchMedia('(display-mode: standalone)').matches||('standalone' in navigator&&(navigator as Navigator&{standalone?:boolean}).standalone===true));
   dialog.current?.showModal();
  }
  window.addEventListener('beforeinstallprompt',onPrompt);
  window.addEventListener('appinstalled',onInstalled);
  window.addEventListener('fomodeal-install',open);
  return ()=>{window.removeEventListener('beforeinstallprompt',onPrompt);window.removeEventListener('appinstalled',onInstalled);window.removeEventListener('fomodeal-install',open);};
 },[]);
 async function install(){
  if(!installEvent)return;
  try{await installEvent.prompt();await installEvent.userChoice;}catch{}
  finally{setInstallEvent(null);dialog.current?.close();}
 }
 const nativeUrl=platform==='ios'?iosStore:platform==='android'?androidStore:'';
 return <dialog ref={dialog} className="action-sheet install-sheet" onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
  <div className="sheet-inner">
   <div className="sheet-header"><strong>{ar?'تطبيق فومو ديل':'Get FomoDeal'}</strong>
    <button type="button" className="pill" onClick={()=>dialog.current?.close()} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button></div>
   {installed?<p>{ar?'التطبيق مثبت على هذا الجهاز.':'FomoDeal is installed on this device.'}</p>:nativeUrl?
    <a className="primary install-store-link" href={nativeUrl}><ArrowDownToLine size={18}/>{platform==='ios'?'App Store':'Google Play'}</a>:<>
     {platform==='other'&&iosStore&&<a className="secondary install-store-link" href={iosStore}>App Store</a>}
     {platform==='other'&&androidStore&&<a className="secondary install-store-link" href={androidStore}>Google Play</a>}
     {installEvent?<button type="button" className="primary" onClick={()=>void install()}>{ar?'ثبّت تطبيق الويب':'Install web app'}</button>:
      <p className="muted">{platform==='ios'?(ar?'في Safari، اضغط مشاركة ثم إضافة إلى الشاشة الرئيسية.':'In Safari, tap Share, then Add to Home Screen.'):
       (ar?'افتح قائمة المتصفح واختر تثبيت التطبيق أو الإضافة إلى الشاشة الرئيسية إن توفر الخيار.':'Open your browser menu and choose Install app or Add to Home Screen if available.')}</p>}
    </>}
  </div>
 </dialog>;
}
