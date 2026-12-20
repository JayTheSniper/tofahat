'use client';
import { useEffect } from 'react';
import { getSupabase } from '@/lib/supabase';
import { LEGAL_CONSENT_PENDING_KEY, LEGAL_CONSENT_VERSION } from './legal-consent';

export function LegalConsentRecorder(){
 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  let active=true;
  async function record(userId:string){
   try{
    if(sessionStorage.getItem(LEGAL_CONSENT_PENDING_KEY)!==LEGAL_CONSENT_VERSION)return;
    const {error}=await db!.from('user_consents').upsert({
     user_id:userId,terms_version:LEGAL_CONSENT_VERSION,privacy_version:LEGAL_CONSENT_VERSION,refund_version:LEGAL_CONSENT_VERSION
    },{onConflict:'user_id,terms_version,privacy_version,refund_version',ignoreDuplicates:true});
    if(!error&&active)sessionStorage.removeItem(LEGAL_CONSENT_PENDING_KEY);
   }catch{}
  }
  const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>{
   if(session)window.setTimeout(()=>void record(session.user.id),0);
  });
  void db.auth.getSession().then(({data})=>{if(data.session)void record(data.session.user.id);});
  return ()=>{active=false;subscription.unsubscribe();};
 },[]);
 return null;
}
