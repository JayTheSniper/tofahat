/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MapPin, Sparkles } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';

type NearbyVenue={id:string;name:string;category:string;city:string;distance:number};
type Habit={id:string;title:string;kind:'coffee'|'barber'|'pharmacy'};

export function NearestVenueBanner({stage=false}:{stage?:boolean}){
 const ar=useLocale()==='ar';
 const [venue,setVenue]=useState<NearbyVenue|null>(null),[habit,setHabit]=useState<Habit|null>(null);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{
  let active=true;
  const db=getSupabase();
  if(!db||!navigator.geolocation||!navigator.permissions)return ()=>{active=false;};
  void navigator.permissions.query({name:'geolocation'}).then(permission=>{
   if(!active||permission.state!=='granted')return;
   navigator.geolocation.getCurrentPosition(position=>{
    if(!active)return;
    void (async()=>{
     const result=await db.rpc('ambient_nearest_venue_card_v1',{p_lat:position.coords.latitude,p_lng:position.coords.longitude});
     if(!active||result.error)return;
     const row=Array.isArray(result.data)?result.data[0] as {id:string;name:string;category:string;city:string;distance_m:number}|undefined:undefined;
     const found=row&&row.distance_m<=300?{id:row.id,name:row.name,category:row.category,city:row.city,distance:row.distance_m}:null;
     setVenue(found);
     if(found){
      const {data:{session}}=await db.auth.getSession();
      if(!active||!session)return;
      const saved=await db.from('ambient_habits').select('id,title,kind').eq('venue_id',found.id).eq('active',true)
       .order('updated_at',{ascending:false}).limit(1).maybeSingle();
      if(active&&!saved.error&&saved.data)setHabit(saved.data as Habit);
     }
    })();
   },()=>{}, {enableHighAccuracy:false,timeout:7000,maximumAge:30000});
  }).catch(()=>{});
  return ()=>{active=false;};
 },[]);
 async function reorder(){
  if(!habit)return;
  const db=getSupabase();if(!db){setMessage(ar?'الخدمة غير متاحة الآن.':'Service is unavailable.');return;}
  setBusy(true);const result=await db.rpc('ambient_repeat_habit_v1',{p_habit:habit.id});
  setMessage(result.error?(ar?'تعذر إرسال الطلب؛ افتح عروض جنبك للمراجعة.':'Could not send the request. Open Nearby to review.'):(ar?'وصل طلبك إلى '+(venue?.name||'المتجر')+'.':'Request sent to '+(venue?.name||'the venue')+'.'));
  setBusy(false);
 }
 if(!venue)return null;
 return <aside className={'nearest-venue-banner'+(stage?' is-stage':'')} aria-label={ar?'عرض قريب':'Nearby offer'}>
  <span className="nearest-venue-icon"><MapPin size={17}/></span>
  <div className="nearest-venue-copy"><strong>{ar?'أقرب عرض ليك دلوقتي':'Closest offer now'}</strong>
   <span>{venue.name} · {venue.distance} {ar?'متر':'m'}{habit?' · '+habit.title:''}</span>
   {message&&<small role="status">{message}</small>}
  </div>
  {habit?<button type="button" className="nearest-venue-action" disabled={busy} onClick={()=>void reorder()}><Sparkles size={15}/>{busy?(ar?'جارٍ الإرسال':'Sending…'):(ar?'اطلبها الآن':'Reorder')}</button>:
   <Link className="nearest-venue-action" href="/nearby">{ar?'افتح عروض جنبك':'Open Nearby'}</Link>}
 </aside>;
}
