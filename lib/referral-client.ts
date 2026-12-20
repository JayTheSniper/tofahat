'use client';
import { getSupabase } from './supabase';
import { referralCode } from './referral';

// Share one in-flight lookup across the cards currently on screen.
let pending:Promise<string>|null=null;
export function loadReferralCode():Promise<string>{
 if(pending)return pending;
 const db=getSupabase();
 if(!db)return Promise.resolve('');
 pending=Promise.resolve(db.rpc('my_referral_code'))
  .then(({data})=>typeof data==='string'?referralCode(data):'')
  .catch(()=>'')
  .finally(()=>{pending=null;});
 return pending;
}
