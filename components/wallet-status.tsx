'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/market';
import { useLocale } from './site';
export function WalletStatus(){
 const locale=useLocale(),ar=locale==='ar';
 const [balance,setBalance]=useState<number|null>(null),[loaded,setLoaded]=useState(false);
 useEffect(()=>{const db=getSupabase();if(!db){queueMicrotask(()=>setLoaded(true));return;}
  let active=true;
  async function load(){
   const {data:{user}}=await db!.auth.getUser();
   if(!active)return;
   if(user){const r=await db!.rpc('escrow_availability_v1');if(active&&!r.error)setBalance(Number(r.data));}
   if(active)setLoaded(true);
  }
  void load();return ()=>{active=false;};
 },[]);
 return <main className="wallet-status"><h1>{ar?'محفظتي والتأمين':'Wallet & escrow'}</h1>
  <section className="account-section"><h2>{ar?'التأمين المتاح':'Available escrow'}</h2>
   <p className="price">{balance===null?'—':money(balance,locale)}</p>
   {loaded&&balance===null&&<Link className="pill" href="/account">{ar?'الدخول إلى حسابي':'Open my account'}</Link>}
  </section>
  <section className="account-section"><h2>{ar?'إعداد الدفع':'Payment setup'}</h2>
   <p>{ar?'إضافة وسيلة دفع متوقفة حتى تفعيل مزوّد الدفع المعتمد. لا ترسل بيانات البنك أو البطاقة هنا.':'Adding a payment method requires an authorized payment provider. Do not enter bank or card details here.'}</p>
  </section>
  <section className="account-section"><h2>{ar?'شركاء فومو':'Fomo partners'}</h2>
   <p>{ar?'افتح لوحة الشركاء لعرض إحالاتك ورصيد النقد ورصيد فومو.':'Open the partner hub to view referrals, cash balance, and Fomo credits.'}</p>
   <Link className="primary" href="/partners">{ar?'شركاء فومو':'Fomo partners'}</Link>
  </section>
 </main>;
}
