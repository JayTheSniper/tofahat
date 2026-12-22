'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Copy, ShieldCheck, Wallet } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/market';
import { useLocale } from './site';

type Order={id:string;listing_id:string;buyer_id:string;seller_id:string;device_price_piasters:number;buyer_total_due_piasters:number;order_status:string;payment_status:string;created_at:string};
type Handover={orderId:string;token:string;bagCode:string};
type Balances={cash_piasters:number;credit_piasters:number};

export function WalletStatus(){
 const locale=useLocale(),ar=locale==='ar';
 const [escrow,setEscrow]=useState<number|null>(null),[balances,setBalances]=useState<Balances>({cash_piasters:0,credit_piasters:0});
 const [orders,setOrders]=useState<Order[]>([]),[uid,setUid]=useState(''),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [issued,setIssued]=useState<Record<string,Handover>>({}),[incoming,setIncoming]=useState<Handover|null>(null);
 const refresh=useCallback(async()=>{
  const db=getSupabase();if(!db){setLoaded(true);setMessage(ar?'الخدمة غير متاحة الآن.':'Wallet service is unavailable.');return;}
  const {data:{user}}=await db.auth.getUser();
  if(!user){setUid('');setLoaded(true);return;}
  setUid(user.id);
  const [escrowResult,partnerResult,teamResult,orderResult]=await Promise.all([
   db.rpc('escrow_availability_v1'),db.rpc('partner_wallet_summary_v1'),db.rpc('field_team_wallet_summary_v1'),
   db.from('orders').select('id,listing_id,buyer_id,seller_id,device_price_piasters,buyer_total_due_piasters,order_status,payment_status,created_at')
    .or('buyer_id.eq.'+user.id+',seller_id.eq.'+user.id).order('created_at',{ascending:false}).limit(30)
  ]);
  if(!escrowResult.error)setEscrow(Number(escrowResult.data));
  const p=partnerResult.error?null:partnerResult.data as Partial<Balances>|null;
  const t=teamResult.error?null:teamResult.data as Partial<Balances>|null;
  setBalances({cash_piasters:Number(p?.cash_piasters||0)+Number(t?.cash_piasters||0),credit_piasters:Number(p?.credit_piasters||0)+Number(t?.credit_piasters||0)});
  if(orderResult.error)setMessage(ar?'تعذر تحميل سجل الطلبات.':'Could not load your order history.');else setOrders((orderResult.data||[]) as Order[]);
  setLoaded(true);
 },[ar]);
 useEffect(()=>{
  queueMicrotask(()=>void refresh());const db=getSupabase();if(!db)return;
  const {data:{subscription}}=db.auth.onAuthStateChange(()=>void refresh());return()=>subscription.unsubscribe();
 },[refresh]);
 useEffect(()=>{const url=new URL(window.location.href),orderId=url.searchParams.get('handoverOrder'),token=url.searchParams.get('handoverToken'),bagCode=url.searchParams.get('handoverCode');
  if(orderId&&/^[0-9a-f-]{36}$/i.test(orderId)&&token?.length===43&&bagCode&&/^#FD-\d{4}$/.test(bagCode)){
   queueMicrotask(()=>setIncoming({orderId,token,bagCode}));window.history.replaceState({},'',window.location.pathname);
  }
 },[]);
 async function issue(orderId:string){
  const db=getSupabase();if(!db)return;const {data:{session}}=await db.auth.getSession();if(!session)return;
  setBusy(true);setMessage('');
  try{
   const response=await fetch('/api/orders/handover',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({action:'issue',orderId})});
   const data=await response.json() as {token?:string;bagCode?:string;error?:string};
   if(!response.ok||!data.token||!data.bagCode){setMessage(data.error|| (ar?'تعذر إصدار رمز التسليم.':'Could not issue the handover code.'));return;}
   setIssued(current=>({...current,[orderId]:{orderId,token:data.token!,bagCode:data.bagCode!}}));
  }catch{setMessage(ar?'تعذر الاتصال بخدمة التسليم.':'Could not reach handover service.');}
  finally{setBusy(false);}
 }
 async function shareHandover(value:Handover){
  const url=new URL('/wallet',window.location.origin);url.searchParams.set('handoverOrder',value.orderId);url.searchParams.set('handoverToken',value.token);url.searchParams.set('handoverCode',value.bagCode);
  try{if(navigator.share)await navigator.share({title:ar?'تأكيد تسليم فومو':'FomoDeal handover',text:(ar?'رمز التسليم: ':'Delivery code: ')+value.bagCode,url:url.toString()});
   else{await navigator.clipboard.writeText(url.toString());setMessage(ar?'تم نسخ رابط التسليم الآمن.':'Secure handover link copied.');}}
  catch{setMessage(ar?'تعذرت المشاركة.':'Sharing was cancelled or unavailable.');}
 }
 async function confirmIncoming(){
  if(!incoming)return;const db=getSupabase();if(!db)return;const {data:{session}}=await db.auth.getSession();if(!session)return;
  setBusy(true);setMessage('');
  try{
   const response=await fetch('/api/orders/handover',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
    body:JSON.stringify({action:'scan',orderId:incoming.orderId,token:incoming.token,bagCode:incoming.bagCode})});
   const data=await response.json() as {error?:string};
   if(!response.ok){setMessage(data.error||(ar?'لم يتم تأكيد التسليم.':'Handover was not confirmed.'));return;}
   setIncoming(null);window.history.replaceState({},'',window.location.pathname);setMessage(ar?'تم تأكيد التسليم وتسجيله.':'Handover confirmed and recorded.');await refresh();
  }catch{setMessage(ar?'تعذر الاتصال بخدمة التسليم.':'Could not reach handover service.');}
  finally{setBusy(false);}
 }
 async function copyCode(value:Handover){try{await navigator.clipboard.writeText(value.bagCode);setMessage(ar?'تم نسخ رمز التسليم.':'Delivery code copied.');}catch{setMessage(value.bagCode);}}
 return <main className="wallet-status"><header className="page-heading"><span className="merchant-icon"><Wallet size={22}/></span><div><p className="eyebrow">{ar?'محفظة فومو':'FOMODEAL WALLET'}</p><h1>{ar?'المحفظة والتسليم':'Wallet & handover'}</h1></div></header>
  {!uid&&loaded&&<section className="panel"><h2>{ar?'سجّل الدخول لعرض المحفظة':'Sign in to view your wallet'}</h2><Link className="primary" href="/account">{ar?'فتح الحساب':'Open account'}</Link></section>}
  {uid&&<>
   <section className="panel partner-balance-grid"><article><span>{ar?'الرصيد النقدي':'Instant cash balance'}</span><strong>{money(balances.cash_piasters,locale)}</strong></article>
    <article><span>{ar?'رصيد فومو · تنتهي الصلاحية خلال ٦٠ يوماً':'Fomo credits · expire after 60 days'}</span><strong>{money(balances.credit_piasters,locale)}</strong></article>
    <article><span>{ar?'التأمين المتاح':'Available escrow'}</span><strong>{escrow===null?'—':money(escrow,locale)}</strong></article>
   </section>
   <section className="panel"><h2>{ar?'تأكيد تسليم الطلب':'Confirm an order handover'}</h2><p className="muted">{ar?'المشتري يصدر رمزاً من ٤ أرقام؛ ويؤكد البائع التسليم عبر الرابط الآمن.':'The buyer issues a 4-digit code; the seller confirms receipt using the secure link.'}</p>
    {incoming?<><p>{ar?'رمز التسليم':'Delivery code'} <strong className="team-venue-code" dir="ltr">{incoming.bagCode.slice(-4)}</strong></p><button className="primary" disabled={busy} onClick={()=>void confirmIncoming()}><Check size={16}/>{ar?'أكد استلام الطلب':'Confirm received'}</button></>:<p className="muted">{ar?'افتح رابط التسليم الذي أرسله المشتري للتحقق من الرمز.':'Open the secure handover link shared by the buyer to verify the code.'}</p>}
   </section>
   <section className="panel wallet-orders"><h2>{ar?'الطلبات':'Orders'}</h2>
    {!orders.length&&<p className="muted">{ar?'لا توجد طلبات بعد.':'No orders yet.'}</p>}
    {orders.map(order=>{const buyer=order.buyer_id===uid,code=issued[order.id];return <article className="wallet-order" key={order.id}>
     <div><strong>{buyer?(ar?'مشترياتك':'Purchase'):(ar?'بيعك':'Sale')}</strong><p className="muted" dir="ltr">{order.id.slice(0,8)} · {order.order_status} · {order.payment_status}</p><strong>{money(buyer?order.buyer_total_due_piasters:order.device_price_piasters,locale)}</strong></div>
     {buyer&&order.payment_status==='paid'&&order.order_status==='handover_pending'&&!code&&<button className="primary" disabled={busy} onClick={()=>void issue(order.id)}><ShieldCheck size={16}/>{ar?'أصدر رمز التسليم':'Issue handover code'}</button>}
     {code&&<div className="handover-code"><span>{ar?'رمز التسليم · ٤ أرقام':'4-digit delivery code'}</span><strong dir="ltr">{code.bagCode.slice(-4)}</strong><div className="actions"><button className="secondary" onClick={()=>void copyCode(code)}><Copy size={15}/>{ar?'نسخ':'Copy'}</button><button className="primary" onClick={()=>void shareHandover(code)}>{ar?'أرسل رابط التأكيد للبائع':'Share secure link'}</button></div><small className="muted">{ar?'احتفظ بالرابط حتى يؤكد البائع الاستلام.':'Keep the link until the seller confirms receipt.'}</small></div>}
    </article>;})}
   </section>
   <section className="panel"><h2>{ar?'بطاقة الشريك':'Partner card'}</h2><p className="muted">{ar?'إيرادات الشركاء وسجل الإحالات في لوحة شركاء فومو.':'Partner earnings and referral history are available in the partner hub.'}</p><Link className="primary" href="/partners">{ar?'فتح لوحة الشركاء':'Open partner hub'}</Link></section>
  </>}
  {loaded&&message&&<p className="panel" role="status">{message}</p>}
 </main>;
}
