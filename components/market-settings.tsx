'use client';
import { useEffect, useState } from 'react';
import { useLocale } from './site';
import { InviteAlerts } from './invite-alerts';
import Link from 'next/link';
import { ArrowDownToLine, BellRing } from 'lucide-react';
import { categoryNames, cityNames, defaultPreferences, marketCategories, marketCities, readPreferences, roleNames, roles,
 type MarketPreferences } from '@/lib/market-categories';
import { getSupabase } from '@/lib/supabase';
import { readInterestSignals } from '@/lib/interest-signals';
export function MarketSettings(){
 const locale=useLocale(),ar=locale==='ar';
 const [prefs,setPrefs]=useState<MarketPreferences>(defaultPreferences),[message,setMessage]=useState('');
 useEffect(()=>{queueMicrotask(()=>setPrefs(readPreferences()));},[]);
 useEffect(()=>{
  let active=true;
  const timer=window.setTimeout(()=>void (async()=>{
   if(!('serviceWorker' in navigator))return;
   const registration=await navigator.serviceWorker.ready,subscription=await registration.pushManager.getSubscription();
   if(!active||!subscription)return;
   const db=getSupabase(),{data:{session}}=db?await db.auth.getSession():{data:{session:null}};
   await fetch('/api/notifications/subscribe',{method:'POST',headers:{'Content-Type':'application/json',...(session?{Authorization:'Bearer '+session.access_token}:{})},body:JSON.stringify({subscription:subscription.toJSON(),preferences:{...prefs,signals:readInterestSignals()}})}).catch(()=>{});
  })(),500);
  return()=>{active=false;clearTimeout(timer);};
 },[prefs]);
 function save(p:MarketPreferences){setPrefs(p);try{localStorage.setItem('tofahat-market-preferences',JSON.stringify(p));}catch{}}
 async function toggleAlerts(){
  if(prefs.alerts){save({...prefs,alerts:false});return;}
  if(!('Notification' in window)){setMessage(ar?'التنبيهات غير مدعومة.':'Notifications unavailable.');return;}
  const permission=await Notification.requestPermission();
  if(permission==='granted'){save({...prefs,alerts:true});setMessage(ar?'التنبيهات مفعلة أثناء فتح السوق.':'Alerts enabled while the market is open.');}
  else setMessage(ar?'لم يُسمح بالتنبيهات.':'Permission was not granted.');
 }
 return <section className="market-setup"><h2>{ar?'تفضيلات السوق':'Market preferences'}</h2>
  <div className="market-chips">{roles.map(r=><button key={r} className={'pill '+(prefs.role===r?'selected':'')} onClick={()=>save({...prefs,role:r})}>{roleNames[r][locale]}</button>)}</div>
  <div className="market-chips">{marketCategories.map(c=><button key={c} className={'pill '+(prefs.categories.includes(c)?'selected':'')} onClick={()=>save({...prefs,categories:prefs.categories.includes(c)?prefs.categories.filter(x=>x!==c):[...prefs.categories,c]})}>{categoryNames[c][locale]}</button>)}</div>
  <h3>{ar?'المدن':'Cities'}</h3>
  <div className="market-chips">{marketCities.map(c=><button key={c} className={'pill '+(prefs.cities?.includes(c)?'selected':'')} onClick={()=>save({...prefs,cities:prefs.cities?.includes(c)?prefs.cities.filter(x=>x!==c):[...(prefs.cities||[]),c]})}>{cityNames[c][locale]}</button>)}</div>
  <label>{ar?'كلمات تهمك، افصل بينها بفاصلة':'Keywords, separated by commas'}
   <input className="field" maxLength={200} value={prefs.keywords||''} placeholder={ar?'مثلاً مكيف، سماعات':'e.g. AC, headphones'} onChange={e=>save({...prefs,keywords:e.target.value})}/>
  </label>
  <button className="pill" onClick={()=>void toggleAlerts()}>{prefs.alerts?(ar?'إيقاف التنبيهات':'Disable alerts'):(ar?'تفعيل التنبيهات':'Enable alerts')}</button>
  <p className="muted">{ar?'تطابق التنبيهات الفئات والكلمات والمدن التي تختارها، مع إشارات البحث والمشاهدة المحفوظة على هذا الجهاز. أثناء فتح التطبيق تُراجع الأسواق دورياً؛ وصول التنبيه بعد إغلاقه يحتاج تفعيل خدمة Push ومفاتيحها على الخادم.':'Alerts use your selected categories, keywords, and cities, plus recent searches and views stored on this device. Markets are checked periodically while the app is open; background delivery requires configured server Push keys.'}</p>
  <Link className="secondary" href="/download"><ArrowDownToLine size={16}/><BellRing size={16}/>{ar?'ثبّت التطبيق لمتابعة تنبيهاتك':'Install the app to follow alerts'}</Link>
  <InviteAlerts ar={ar}/>
  {message&&<p role="status">{message}</p>}
 </section>;
}
