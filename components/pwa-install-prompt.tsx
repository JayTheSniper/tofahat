'use client';
import { useEffect, useState } from 'react';
import { ArrowDownToLine, X } from 'lucide-react';
import { useLocale } from './site';

type InstallPromptEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>};

export function PwaInstallPrompt(){
 const ar=useLocale()==='ar';
 const [available,setAvailable]=useState(false),[ios,setIos]=useState(false),[open,setOpen]=useState(false);
 const [installEvent,setInstallEvent]=useState<InstallPromptEvent|null>(null);
 useEffect(()=>{
  if('serviceWorker' in navigator)void navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(()=>{});
  const standalone=window.matchMedia('(display-mode: standalone)').matches||('standalone' in navigator&&(navigator as Navigator&{standalone?:boolean}).standalone===true);
  if(standalone)return;
  let dismissed=false;try{dismissed=Number(localStorage.getItem('fomodeal-install-dismissed-until')||0)>Date.now();}catch{}
  if(dismissed)return;
  const userAgent=navigator.userAgent;
  const isIOS=(/iphone|ipad|ipod/i.test(userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))&&!('MSStream' in window);
  queueMicrotask(()=>{setIos(isIOS);if(isIOS)setOpen(true);});
  function onPrompt(event:Event){event.preventDefault();setInstallEvent(event as InstallPromptEvent);setAvailable(true);setOpen(true);}
  function onInstalled(){setOpen(false);setAvailable(false);setInstallEvent(null);}
  window.addEventListener('beforeinstallprompt',onPrompt);window.addEventListener('appinstalled',onInstalled);
  return ()=>{window.removeEventListener('beforeinstallprompt',onPrompt);window.removeEventListener('appinstalled',onInstalled);};
 },[]);
 function dismiss(){setOpen(false);try{localStorage.setItem('fomodeal-install-dismissed-until',String(Date.now()+7*24*60*60*1000));}catch{}}
 async function install(){
  if(!installEvent)return;
  try{
   await installEvent.prompt();
   const choice=await installEvent.userChoice;
   if(choice.outcome==='dismissed')dismiss();
  }catch{dismiss();}
  finally{setOpen(false);setAvailable(false);setInstallEvent(null);}
 }
 if(!open)return null;
 return <aside className="pwa-install-prompt" aria-label={ar?'تثبيت فومو ديل':'Install FomoDeal'}>
  <span className="pwa-install-icon"><ArrowDownToLine size={19}/></span>
  <div className="pwa-install-copy"><strong>{ar?'نزّل تطبيق فومو بلمسة واحدة':'Add FomoDeal to your home screen'}</strong>
   <small>{ios?(ar?'اضغط مشاركة ثم «إضافة إلى الشاشة الرئيسية».':'Tap Share, then “Add to Home Screen”.'):(ar?'وصول أسرع للمزادات وأدوات البيع.':'Faster access to auctions and seller tools.')}</small>
  </div>
  {available&&<button className="pwa-install-action" type="button" onClick={()=>void install()}>{ar?'تثبيت':'Install'}</button>}
  <button className="pwa-install-close" type="button" onClick={dismiss} aria-label={ar?'إغلاق':'Dismiss'}><X size={17}/></button>
 </aside>;
}
