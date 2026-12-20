'use client';
import { useEffect, useState } from 'react';
import { useLocale } from './site';
import { VipAlertStatus } from './referral-share';
import { categoryNames, defaultPreferences, marketCategories, marketCities, cityLabels, readPreferences, roleNames, roles,
 type MarketPreferences } from '@/lib/market-categories';
export function MarketSettings(){
 const locale=useLocale(),ar=locale==='ar';
 const [prefs,setPrefs]=useState<MarketPreferences>(defaultPreferences),[message,setMessage]=useState('');
 useEffect(()=>{queueMicrotask(()=>setPrefs(readPreferences()));},[]);
 function save(p:MarketPreferences){setPrefs(p);try{localStorage.setItem('tofahat-market-preferences',JSON.stringify(p));}catch{}}
 async function toggleAlerts(){
  if(prefs.alerts){save({...prefs,alerts:false});return;}
  if(!('Notification' in window)){setMessage(ar?'التنبيهات غير مدعومة.':'Notifications unavailable.');return;}
  const permission=await Notification.requestPermission();
  if(permission==='granted'){save({...prefs,alerts:true});setMessage(ar?'التنبيهات مفعلة أثناء فتح السوق.':'Alerts enabled while the market is open.');}
  else setMessage(ar?'لم يُسمح بالتنبيهات.':'Permission was not granted.');
 }
 return <section className="market-setup"><h2>{ar?'حسابي وتفضيلاتي':'My profile & preferences'}</h2>
  <h3>{ar?'المدن':'Cities'}</h3>
  <div className="market-chips">{marketCities.map(c=><button key={c} aria-pressed={!!prefs.cities?.includes(c)} className={'pill '+(prefs.cities?.includes(c)?'selected':'')} onClick={()=>save({...prefs,cities:prefs.cities?.includes(c)?prefs.cities.filter(x=>x!==c):[...(prefs.cities||[]),c]})}>{ar?cityLabels[c]:c}</button>)}</div>
  <h3>{ar?'الاهتمامات':'Interests'}</h3>
  <div className="market-chips">{roles.map(r=><button key={r} className={'pill '+(prefs.role===r?'selected':'')} onClick={()=>save({...prefs,role:r})}>{roleNames[r][locale]}</button>)}</div>
  <div className="market-chips">{marketCategories.map(c=><button key={c} className={'pill '+(prefs.categories.includes(c)?'selected':'')} onClick={()=>save({...prefs,categories:prefs.categories.includes(c)?prefs.categories.filter(x=>x!==c):[...prefs.categories,c]})}>{categoryNames[c][locale]}</button>)}</div>
  <label>{ar?'كلمات تهمك، افصل بينها بفاصلة':'Keywords, separated by commas'}
   <input className="field" maxLength={200} value={prefs.keywords||''} placeholder={ar?'مثلاً مكيف، سماعات':'e.g. AC, headphones'} onChange={e=>save({...prefs,keywords:e.target.value})}/>
  </label>
  <button className="pill" onClick={()=>void toggleAlerts()}>{prefs.alerts?(ar?'إيقاف تنبيهات البرق ⚡':'Disable Lightning Push Alerts ⚡'):(ar?'تفعيل تنبيهات البرق ⚡':'Enable Lightning Push Alerts ⚡')}</button>
  <VipAlertStatus/>
  {message&&<p role="status">{message}</p>}
 </section>;
}
