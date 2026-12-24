'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { clearReferral, pendingReferral, rememberReferral } from '@/lib/referral';
import { setReferralPartner } from '@/lib/user-memory';
import { getSupabase } from '@/lib/supabase';
export function ReferralCapture(){
 const path=usePathname();
 useEffect(()=>{
  const capture=()=>{const code=rememberReferral(window.location.search);if(code)setReferralPartner(code);};
  capture();window.addEventListener('popstate',capture);
  return ()=>window.removeEventListener('popstate',capture);
 },[path]);
 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  let active=true,applying=false;
  async function applySaved(){
   if(applying)return;
   const code=pendingReferral();if(!code)return;
   applying=true;
   try{
    const {data:{session}}=await db!.auth.getSession();
    if(!session)return;
    const {error}=await db!.rpc('apply_referral_code_v1',{p_code:code});
    if(!error)clearReferral();
   }catch{
    // Keep the captured code so a later authenticated session can retry it.
   }finally{
    applying=false;
    if(active)window.dispatchEvent(new Event('fomodeal-referral-refresh'));
   }
  }
  void applySaved();
  const {data:{subscription}}=db.auth.onAuthStateChange(()=>{queueMicrotask(()=>void applySaved());});
  return ()=>{active=false;subscription.unsubscribe();};
 },[]);
 return null;
}
