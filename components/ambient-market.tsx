'use client';
import { useCallback, useEffect, useState } from 'react';
import { MapPin, QrCode, RefreshCw } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';

type Venue={id:string;name:string;category:string;city:string;radius_m:number};
export function AmbientMarket(){
 const ar=useLocale()==='ar';
 const [city,setCity]=useState('Cairo'),[venues,setVenues]=useState<Venue[]>([]),[progress,setProgress]=useState({venues:0,users:0});
 const [code,setCode]=useState(''),[signedIn,setSignedIn]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const load=useCallback(async()=>{
  const db=getSupabase();if(!db){setMessage(ar?'الخدمة غير متاحة الآن.':'Nearby offers are unavailable.');return;}
  setBusy(true);const [{data:{session}},{data,error}]=await Promise.all([
   db.auth.getSession(),db.from('ambient_venues').select('id,name,category,city,radius_m').eq('active',true).ilike('city',city.trim()).order('name').limit(100)
  ]);setSignedIn(!!session);
  if(error)setMessage(ar?'تعذر تحميل الأماكن.':'Could not load venues.');else setVenues((data||[]) as Venue[]);
  const stats=await db.rpc('ambient_city_progress_v1',{p_city:city.trim()});
  if(!stats.error&&stats.data)setProgress({venues:Number(stats.data.venues)||0,users:Number(stats.data.users)||0});
  setBusy(false);
 },[ar,city]);
 useEffect(()=>{queueMicrotask(()=>void load());},[load]);
 useEffect(()=>{const initial=new URLSearchParams(window.location.search).get('code');if(initial&&/^[A-Z0-9]{12}$/i.test(initial))queueMicrotask(()=>setCode(initial.toUpperCase()));},[]);
 async function nearbyCheckin(venue:Venue){
  const db=getSupabase();if(!db)return;
  setMessage('');if(!signedIn){setMessage(ar?'سجّل الدخول لتسجيل الحضور.':'Sign in to check in.');return;}
  if(!navigator.geolocation){setMessage(ar?'الموقع غير مدعوم؛ استخدم رمز المكان بدلاً منه.':'Location is unavailable. Use the venue code instead.');return;}
  setBusy(true);navigator.geolocation.getCurrentPosition(async position=>{
   const result=await db.rpc('ambient_checkin_v1',{p_venue:venue.id,p_lat:position.coords.latitude,p_lng:position.coords.longitude});
   setMessage(result.error?(ar?'تعذر التحقق من وجودك قرب المكان.':'Could not verify that you are near the venue.'):(ar?'تم تسجيل حضورك في ':'Checked in at ')+String(result.data?.venue||venue.name));
   setBusy(false);await load();
  },()=>{setMessage(ar?'لم يُمنح إذن الموقع. يمكنك إدخال رمز QR للمكان.':'Location permission was not granted. Enter the venue QR code instead.');setBusy(false);},{enableHighAccuracy:true,timeout:12000,maximumAge:30000});
 }
 async function qrCheckin(){
  const db=getSupabase();if(!db||!signedIn){setMessage(ar?'سجّل الدخول أولاً.':'Sign in first.');return;}
  const normalized=code.trim().toUpperCase();if(!/^[A-Z0-9]{12}$/.test(normalized)){setMessage(ar?'أدخل رمز المكان المكوّن من ١٢ خانة.':'Enter the 12-character venue code.');return;}
  setBusy(true);const result=await db.rpc('ambient_qr_checkin_v1',{p_code:normalized});
  setMessage(result.error?(ar?'الرمز غير صالح أو المكان غير متاح.':'That code is invalid or the venue is unavailable.'):(ar?'تم تسجيل حضورك في ':'Checked in at ')+String(result.data?.venue||''));setBusy(false);
 }
 return <main className="ambient-page">
  <header className="page-heading"><span className="merchant-icon"><MapPin size={22}/></span><div><p className="eyebrow">{ar?'عروض قريبة منك':'NEARBY OFFERS'}</p><h1>{ar?'عروض جنبك':'Around you'}</h1></div></header>
  <p className="muted">{ar?'تحقق من مكانك بإذن موقع واضح، أو استخدم رمز QR لدى المتجر. لا نحفظ إحداثيات موقعك الخام.':'Check in with your explicit location permission, or use a store QR code. Your raw location coordinates are not stored.'}</p>
  <section className="panel ambient-controls"><label>{ar?'المدينة':'City'}<input className="field" maxLength={80} value={city} onChange={e=>setCity(e.target.value)}/></label><div><strong>{progress.venues}/50</strong><span>{ar?'أماكن مشاركة':'venues'}</span><strong>{progress.users}/200</strong><span>{ar?'مستخدمون':'users'}</span></div></section>
  <section className="panel ambient-qr"><h2><QrCode size={19}/>{ar?'رمز المكان':'Venue code'}</h2><div className="actions"><input className="field" dir="ltr" autoCapitalize="characters" maxLength={12} value={code} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="12 characters"/><button className="primary" disabled={busy} onClick={()=>void qrCheckin()}>{ar?'تحقق':'Check in'}</button></div></section>
  {message&&<p role="status" className="panel">{message}</p>}
  <section className="ambient-list"><div className="section-heading"><h2>{ar?'الأماكن المشاركة':'Participating venues'}</h2><button className="pill" disabled={busy} onClick={()=>void load()}><RefreshCw size={16}/>{ar?'تحديث':'Refresh'}</button></div>
   {!venues.length?<p className="panel">{ar?'لا توجد أماكن نشطة في هذه المدينة بعد.':'No active venues are listed in this city yet.'}</p>:venues.map(venue=><article className="panel ambient-venue" key={venue.id}><div><h3>{venue.name}</h3><p className="muted">{venue.category} · {venue.city} · {venue.radius_m} m</p></div><button className="primary" disabled={busy} onClick={()=>void nearbyCheckin(venue)}>{ar?'تحقق من وجودي':'Check nearby'}</button></article>)}
  </section>
 </main>;
}
