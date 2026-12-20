'use client';
import { useEffect, useState } from 'react';
import { Share2, Zap } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import Link from 'next/link';

export function ReferralShare({auctionId,title}:{auctionId:string;title:string}){
 const ar=useLocale()==='ar';
 const [message,setMessage]=useState('');
 async function share(){
  const db=getSupabase();
  if(!db){setMessage(ar?'الإحالات غير متاحة حالياً.':'Referrals unavailable.');return;}
  const {data,error}=await db.rpc('my_referral_code');
  if(error||typeof data!=='string'||!data){setMessage(ar?'افتح المكافآت للحصول على رمز الإحالة.':'Open rewards to get your referral code.');return;}
  const url=new URL('/',window.location.origin);
  url.searchParams.set('ref',data);url.hash='auction-'+auctionId;
  try{
   if(navigator.share)await navigator.share({title,text:ar?'شاهد هذا المزاد على فومو ديل':'See this auction on Fomo Deal',url:url.href});
   else await navigator.clipboard.writeText(url.href);
   setMessage(ar?'رابط الإحالة جاهز للمشاركة.':'Referral link shared or copied.');
  }catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setMessage(ar?'تعذر نسخ الرابط.':'Unable to share link.');}
 }
 return <div className="referral-share"><button className="pill growth-pill" onClick={()=>void share()}><Share2 size={16}/>{ar?'شارك واكسب':'Share & Earn'}</button>
  {message&&<small role="status">{message} <Link href="/rewards">{ar?'المكافآت':'Rewards'}</Link></small>}
 </div>;
}

export function ReferralLanding(){
 const ar=useLocale()==='ar';
 const [pending,setPending]=useState(false);
 useEffect(()=>{
  const ref=new URLSearchParams(window.location.search).get('ref');
  if(ref&&/^[A-Z0-9-]{4,40}$/i.test(ref)){
   try{localStorage.setItem('fomo-pending-referral',ref.toUpperCase());setPending(true);}catch{}
  }
 },[]);
 return pending?<div className="panel"><Link className="pill" href="/rewards">{ar?'تطبيق رمز الإحالة في المكافآت':'Apply referral in Rewards'}</Link></div>:null;
}
export function VipAlertStatus(){
 const ar=useLocale()==='ar';
 return <div className="vip-status"><Zap size={16}/><strong>VIP Sniper Alert</strong><span>{ar?'القياسي · تأخير 30 ثانية':'Standard · 30s delay'}</span>
 <small>{ar?'يتطلب فتح التنبيه الفوري 3 دعوات موثقة.':'Instant alerts require 3 verified invites.'}</small></div>;
}
