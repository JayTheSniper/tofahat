'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, Share2 } from 'lucide-react';
import { loadReferralCode } from '@/lib/referral-client';
import { referralUrl } from '@/lib/referral';

export function InviteAlerts({ar}:{ar:boolean}){
 const [code,setCode]=useState(''),[loaded,setLoaded]=useState(false),[status,setStatus]=useState('');
 useEffect(()=>{
  let active=true;
  void loadReferralCode().then(c=>{if(active){setCode(c);setLoaded(true);}});
  return ()=>{active=false;};
 },[]);
 async function invite(){
  const url=new URL(referralUrl('/',code),window.location.origin).toString();
  const text=ar?'انضم إلى مزادات فومو ديل ⚡':'Join FomoDeal auctions ⚡';
  try{
   if(navigator.share){await navigator.share({title:'FomoDeal',text,url});return;}
   await navigator.clipboard.writeText(text+' '+url);
   setStatus(ar?'تم نسخ رابط الدعوة':'Invitation link copied');
  }catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setStatus(ar?'تعذرت المشاركة على هذا الجهاز.':'Sharing is unavailable on this device.');}
 }
 return <div className="invite-alerts">
  <span className="arena-mode"><Bell size={16}/> VIP Sniper Alerts ⚡</span>
  <p>{ar?'ميزة تنبيهات VIP بعد 3 دعوات مؤكدة غير مفعّلة بعد. التنبيهات الحالية تُحدّث دورياً أثناء فتح الموقع.':
   'VIP alerts after three confirmed invitations are not enabled yet. Current alerts refresh periodically while the site is open.'}</p>
  {loaded&&(code?<button type="button" className="secondary" onClick={()=>void invite()}><Share2 size={16}/> {ar?'ادعُ أصدقاءك':'Invite friends'}</button>:
   <Link className="secondary" href="/account">{ar?'سجّل الدخول للحصول على رابطك':'Sign in for your invite link'}</Link>)}
  {status&&<p role="status">{status}</p>}
 </div>;
}
