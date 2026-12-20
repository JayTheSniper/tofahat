'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { rememberReferral } from '@/lib/referral';
import { getSupabase } from '@/lib/supabase';
export function ReferralCapture(){
 const path=usePathname();
 useEffect(()=>{
  const capture=()=>rememberReferral(window.location.search);
  capture();window.addEventListener('popstate',capture);
  return ()=>window.removeEventListener('popstate',capture);
 },[path]);
 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  const {data:{subscription}}=db.auth.onAuthStateChange(()=>{
   queueMicrotask(()=>window.dispatchEvent(new Event('fomodeal-referral-refresh')));
  });
  return ()=>subscription.unsubscribe();
 },[]);
 return null;
}
