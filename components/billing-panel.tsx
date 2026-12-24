'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CreditCard, ShieldCheck } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { currencies, currencyForCountry, type BillingKind, type Currency } from '@/lib/monetization';
import { useLocale } from './site';
import { useRegion } from './regional-settings';

type Options={providers:Array<{id:'stripe'|'paymob'|'tap';ready:boolean}>;prices:Record<BillingKind,Record<Currency,number|null>>;sandbox:boolean;paymobMethods:Record<Currency,string[]>};
function format(amount:number,currency:Currency,ar:boolean) {
 return new Intl.NumberFormat(ar?'ar-EG':'en-US',{style:'currency',currency}).format(amount/100);
}
export function BillingPanel() {
 const ar=useLocale()==='ar',params=useSearchParams(),region=useRegion();
 const kind:BillingKind=params.get('kind')==='verified'?'verified':'boost';
 const listingId=params.get('listingId')||'',sessionId=params.get('session')||'';
 const selectedCurrency=params.get('currency');
 const hasSelectedCurrency=selectedCurrency==='SAR'||selectedCurrency==='EGP';
 const [options,setOptions]=useState<Options|null>(null),[currency,setCurrency]=useState<Currency>(selectedCurrency==='SAR'||selectedCurrency==='EGP'?selectedCurrency:'EGP');
 const [budget,setBudget]=useState(()=>{const value=Number(params.get('budget')),sar=params.get('currency')==='SAR';return Number.isSafeInteger(value)&&value>=(sar?15:50)&&value<=(sar?100:300)?value:sar?30:100;});
 const [method,setMethod]=useState('');
 const [provider,setProvider]=useState<'stripe'|'paymob'|'tap'>('stripe');
 const [signed,setSigned]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [customer,setCustomer]=useState({firstName:'',lastName:'',email:'',phone:'',city:'',country:'EG'});
 useEffect(()=>{void fetch('/api/monetization/options').then(r=>r.json()).then((o:Options)=>{setOptions(o);
  const first=o.providers.find(p=>p.ready);if(first)setProvider(first.id);
 }).catch(()=>setMessage(ar?'تعذر تحميل خيارات الدفع.':'Could not load payment options.'));},[ar]);
 useEffect(()=>{
  if(!region)return;
  const c=region.region;
  queueMicrotask(()=>{if(!hasSelectedCurrency){const next=kind==='boost'?(c==='SA'?'SAR':'EGP'):currencyForCountry(c);setCurrency(next);if(kind==='boost')setBudget(next==='SAR'?30:100);}setCustomer(v=>({...v,country:c,city:v.city||region.city}));});
 },[region,kind,hasSelectedCurrency]);
 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  void db.auth.getSession().then(({data})=>{
   setSigned(!!data.session);
   if(data.session)setCustomer(c=>({...c,email:data.session?.user.email||c.email}));
  });
 },[]);
 useEffect(()=>{
  if(!sessionId||!signed)return;
  const db=getSupabase();if(!db)return;
  void db.auth.getSession().then(async({data})=>{
   if(!data.session)return;
   const r=await fetch('/api/monetization/confirm',{method:'POST',headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},body:JSON.stringify({session:sessionId})});
   const result=await r.json() as {status?:string};
   setMessage(result.status==='paid'?(ar?'تم تأكيد الدفع.':'Payment confirmed.'):
    params.get('cancelled')?(ar?'أُلغي الدفع.':'Checkout cancelled.'):(ar?'لم يُؤكد الدفع بعد. حدّث الصفحة لاحقاً.':'Payment is not confirmed yet. Refresh to check again.'));
  }).catch(()=>setMessage(ar?'تعذر تأكيد الدفع.':'Could not confirm payment.'));
 },[sessionId,signed,ar,params]);
 async function pay() {
  const db=getSupabase();if(!db)return;
  const {data:{session}}=await db.auth.getSession();if(!session){setMessage(ar?'سجّل الدخول أولاً.':'Sign in first.');return;}
  setBusy(true);setMessage('');
  try{
   const response=await fetch('/api/monetization/checkout',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
    body:JSON.stringify({kind,listingId,currency,provider,customer,boostBudgetMinor:kind==='boost'?budget*100:undefined,method:provider==='paymob'?method:undefined})});
   const result=await response.json() as {url?:string;sandbox?:boolean;error?:string};
   if(result.url){window.location.assign(result.url);return;}
   setMessage(result.sandbox?(ar?'معاينة فقط. لم يُحصّل مبلغ ولم تُفعّل المزايا.':'Preview only. No payment was collected or benefits activated.'):
    result.error||(ar?'تعذر بدء الدفع.':'Checkout could not start.'));
  }catch{setMessage(ar?'تعذر الاتصال بالدفع.':'Could not connect to checkout.');}
  finally{setBusy(false);}
 }
 const amount=kind==='boost'?budget*100:options?.prices?.[kind]?.[currency],ready=options?.providers.filter(p=>p.ready)||[];
 const budgetMinimum=currency==='SAR'?15:50,budgetMaximum=currency==='SAR'?100:300,budgetStep=currency==='SAR'?5:10;
 const sandboxCheckout=!!options&&(options.sandbox||!ready.length||!amount);
 const change=(key:keyof typeof customer,value:string)=>setCustomer(c=>({...c,[key]:value}));
 return <main className="commerce-page">
  <header className="commerce-heading"><CreditCard size={24}/><div><p className="eyebrow">{ar?'فوموديل':'FOMODEAL'}</p>
   <h1>{kind==='boost'?'FomoDeal Boost':'FomoDeal Verified'}</h1></div></header>
  {sessionId?<section className="panel"><p role="status">{message||(ar?'سجّل الدخول لتأكيد الدفع.':'Sign in to confirm payment.')}</p>
   <Link className="primary" href={kind==='boost'?'/market':'/account'}>{ar?'متابعة':'Continue'}</Link></section>:<>
  <section className="panel commerce-checkout">
   <p>{kind==='boost'?(ar?'ترويج السوق في أعلى المنصة لمدة ٢٤ ساعة مع تنبيه محلي داخل الموقع.':'Feature your market for 24 hours with an on-site local alert.'):
    (ar?'اشتراك توثيق شهري بعد مراجعة الهوية. تظهر الشارة بعد الموافقة وتأكيد الدفع.':'Monthly verification requires identity review. The badge appears after approval and payment.')}</p>
   <label>{ar?'العملة':'Currency'}<select className="field" value={currency} onChange={e=>{const next=e.target.value as Currency;setCurrency(next);setMethod('');if(kind==='boost')setBudget(next==='SAR'?30:100);}}>
    {(kind==='boost'?(['EGP','SAR'] as Currency[]):currencies).map(c=><option key={c}>{c}</option>)}</select></label>
   {kind==='boost'&&<label>{ar?'ميزانية الحملة لمدة ٢٤ ساعة':'24-hour campaign budget'} · {budget} {currency}<input className="field" type="range" min={budgetMinimum} max={budgetMaximum} step={budgetStep} value={budget} onChange={event=>setBudget(Number(event.target.value))}/><span className="muted">{budgetMinimum} {currency} – {budgetMaximum} {currency}</span></label>}
   {amount?<strong className="price">{format(amount,currency,ar)} {kind==='verified'&&provider==='stripe'?(ar?'شهرياً':' / month'):''}</strong>:
    <p className="muted">{ar?'السعر غير مهيأ.':'Price is not configured.'}</p>}
   {ready.length>0&&<label>{ar?'بوابة الدفع':'Payment provider'}<select className="field" value={provider} onChange={e=>{setProvider(e.target.value as typeof provider);setMethod('');}}>
    {ready.map(p=><option value={p.id} key={p.id}>{p.id==='paymob'?'Paymob':p.id==='tap'?'Tap':'Stripe'}</option>)}</select></label>}
   {provider==='paymob'&&!!options?.paymobMethods?.[currency]?.length&&<label>{ar?'طريقة الدفع':'Payment method'}<select className="field" value={method} onChange={e=>setMethod(e.target.value)}>
    <option value="">{ar?'الخيارات المتاحة في بوابة الدفع':'Available at hosted checkout'}</option>
    {options.paymobMethods[currency].map(m=><option key={m} value={m}>{m}</option>)}</select></label>}
   {kind==='verified'&&provider!=='stripe'&&ready.length>0&&<p className="muted">{ar?'تغطية ٣٠ يوماً، تتجدد بالدفع اليدوي.':'30-day access, renewed manually.'}</p>}
   {!sandboxCheckout&&provider!=='stripe'&&ready.length>0&&<div className="billing-fields">
    {([['firstName',ar?'الاسم':'First name'],['lastName',ar?'اسم العائلة':'Last name'],['email',ar?'البريد':'Email'],['phone',ar?'الهاتف مع رمز الدولة، مثل +20 1012345678':'Phone, e.g. +20 1012345678'],['city',ar?'المدينة':'City'],['country',ar?'رمز الدولة':'Country code']] as const).map(([key,label])=>
     <label key={key}>{label}<input className="field" value={customer[key]} onChange={e=>change(key,e.target.value)}/></label>)}
   </div>}
   {signed?<button className="primary" disabled={busy||(!sandboxCheckout&&(!amount||!ready.length))||(kind==='boost'&&!listingId)} onClick={()=>void pay()}>
    {sandboxCheckout?(ar?'جرّب معاينة الدفع':'Preview checkout'):(ar?'متابعة للدفع':'Continue to payment')}</button>:
    <Link className="primary" href="/account">{ar?'سجّل الدخول للمتابعة':'Sign in to continue'}</Link>}
   {options&&!ready.length&&<p className="muted">{ar?'الدفع الحقيقي غير مهيأ حالياً.':'Live payments are not configured.'}</p>}
   {kind==='verified'&&<p className="muted"><ShieldCheck size={16}/> {ar?'الدفع لا يمنح الشارة قبل المراجعة.':'Payment alone does not grant verification.'}</p>}
  </section></>}
  {message&&<p className="panel" role="status">{message}</p>}
 </main>;
}
