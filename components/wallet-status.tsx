'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Copy, ShieldCheck, Wallet, Zap } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/market';
import { useLocale } from './site';
import { ShippingAddressForm, CreateShipment } from './shipping-actions';
import { FomoShieldBadge } from './fomo-shield-badge';
import { FomoShieldShipment } from './fomo-shield-shipment';
import { NeighborhoodLeaderboard } from './neighborhood-leaderboard';

type Order={id:string;listing_id:string;buyer_id:string;seller_id:string;device_price_piasters:number;buyer_total_due_piasters:number;order_status:string;payment_status:string;fomo_shield_state:string;shipment_deadline_at:string|null;created_at:string};
type Handover={orderId:string;token:string;bagCode:string};
type Balances={cash_piasters:number;credit_piasters:number};
type Conversion={cash_amount_piasters:number;credit_amount_piasters:number;expires_at:string};

export function WalletStatus(){
 const locale=useLocale(),ar=locale==='ar';
 const [escrow,setEscrow]=useState<number|null>(null),[balances,setBalances]=useState<Balances>({cash_piasters:0,credit_piasters:0});
 const [orders,setOrders]=useState<Order[]>([]),[uid,setUid]=useState(''),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [conversions,setConversions]=useState<Conversion[]>([]),[otpByOrder,setOtpByOrder]=useState<Record<string,string>>({}),[sellerOtp,setSellerOtp]=useState<Record<string,string>>({}),[shieldMode,setShieldMode]=useState<'stripe'|'sandbox'>('stripe');
 const [issued,setIssued]=useState<Record<string,Handover>>({}),[incoming,setIncoming]=useState<Handover|null>(null),[deleting,setDeleting]=useState(false);
 const refresh=useCallback(async()=>{
  const db=getSupabase();if(!db){setLoaded(true);setMessage(ar?'الخدمة غير متاحة الآن.':'Wallet service is unavailable.');return;}
  const {data:{user}}=await db.auth.getUser();
  if(!user){setUid('');setLoaded(true);return;}
  setUid(user.id);
  const [escrowResult,partnerResult,teamResult,orderResult,conversionResult]=await Promise.all([
   db.rpc('escrow_availability_v1'),db.rpc('partner_wallet_summary_v1'),db.rpc('field_team_wallet_summary_v1'),
   db.from('orders').select('id,listing_id,buyer_id,seller_id,device_price_piasters,buyer_total_due_piasters,order_status,payment_status,fomo_shield_state,shipment_deadline_at,created_at')
    .or('buyer_id.eq.'+user.id+',seller_id.eq.'+user.id).order('created_at',{ascending:false}).limit(30),
   db.from('fomo_credit_conversions').select('cash_amount_piasters,credit_amount_piasters,expires_at').eq('user_id',user.id).gt('expires_at',new Date().toISOString())
  ]);
  if(!escrowResult.error)setEscrow(Number(escrowResult.data));
  const p=partnerResult.error?null:partnerResult.data as Partial<Balances>|null;
  const t=teamResult.error?null:teamResult.data as Partial<Balances>|null;
  setBalances({cash_piasters:Number(p?.cash_piasters||0)+Number(t?.cash_piasters||0),credit_piasters:Number(p?.credit_piasters||0)+Number(t?.credit_piasters||0)});
  if(orderResult.error)setMessage(ar?'تعذر تحميل سجل الطلبات.':'Could not load your order history.');else setOrders((orderResult.data||[]) as Order[]);
  setConversions(conversionResult.error?[]:(conversionResult.data||[]) as Conversion[]);
  setLoaded(true);
 },[ar]);
 useEffect(()=>{
  queueMicrotask(()=>void refresh());const db=getSupabase();if(!db)return;
  const {data:{subscription}}=db.auth.onAuthStateChange(()=>void refresh());return()=>subscription.unsubscribe();
 },[refresh]);
 useEffect(()=>{
  if(!orders.some(order=>order.fomo_shield_state==='shipment_verified'))return;
  const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void refresh();},15_000);
  return()=>window.clearInterval(timer);
 },[orders,refresh]);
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
  try{if(navigator.share)await navigator.share({title:ar?'تأكيد تسليم فوموديل':'FomoDeal handover',text:(ar?'رمز التسليم: ':'Delivery code: ')+value.bagCode,url:url.toString()});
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
 async function startShield(orderId:string){
  const db=getSupabase();if(!db)return;const {data:{session}}=await db.auth.getSession();if(!session)return;
  setBusy(true);setMessage('');
  try{
   const response=await fetch('/api/fomo-shield/authorize',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({orderId,provider:shieldMode})});
   const data=await response.json() as {checkoutUrl?:string;error?:string;message?:string};
   if(!response.ok){setMessage(data.error|| (ar?'تعذر بدء التفويض.':'Could not start the authorization.'));return;}
   if(data.checkoutUrl){window.location.assign(data.checkoutUrl);return;}
   setMessage(data.message||(ar?'تم إنشاء وضع المحاكاة. لا توجد أموال حقيقية.':'Sandbox hold created. No real funds moved.'));await refresh();
  }catch{setMessage(ar?'تعذر الاتصال بمزوّد الدفع.':'Could not reach the payment provider.');}
  finally{setBusy(false);}
 }
 async function revealCode(orderId:string){
  const db=getSupabase();if(!db)return;const {data:{session}}=await db.auth.getSession();if(!session)return;
  setBusy(true);
  try{const response=await fetch('/api/fomo-shield/otp?orderId='+encodeURIComponent(orderId),{headers:{Authorization:'Bearer '+session.access_token},cache:'no-store'});
   const data=await response.json() as {code?:string;error?:string};if(!response.ok||!data.code){setMessage(data.error||(ar?'الرمز غير متاح بعد.':'Code not available yet.'));return;}
   setOtpByOrder(value=>({...value,[orderId]:data.code!}));
  }catch{setMessage(ar?'تعذر جلب رمز التسليم.':'Could not load the delivery code.');}
  finally{setBusy(false);}
 }
 async function confirmShield(orderId:string){
  const db=getSupabase();if(!db)return;const {data:{session}}=await db.auth.getSession();if(!session)return;
  setBusy(true);setMessage('');
  try{const response=await fetch('/api/fomo-shield/delivery',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({orderId,code:sellerOtp[orderId]||''})});
   const data=await response.json() as {error?:string;message?:string};setMessage(response.ok?(data.message||(ar?'تم تأكيد التسليم.':'Delivery confirmed.')):(data.error||(ar?'تعذر التأكيد.':'Could not confirm delivery.')));
   if(response.ok)await refresh();
  }catch{setMessage(ar?'تعذر الاتصال بخدمة التسليم.':'Could not reach delivery confirmation.');}
  finally{setBusy(false);}
 }
 async function convertCash(){
  const db=getSupabase();if(!db)return;setBusy(true);setMessage('');
  const {data,error}=await db.rpc('convert_partner_cash_to_fomo_v1');
  if(error)setMessage(ar?'لا يوجد رصيد نقدي مؤهل للتحويل.':'No eligible cash balance is available to convert.');
  else{const result=data as {cash_converted_piasters?:number;credit_awarded_piasters?:number};setMessage((ar?'تم تحويل ':'Converted ')+money(Number(result.cash_converted_piasters||0),locale)+' → '+money(Number(result.credit_awarded_piasters||0),locale));await refresh();}
  setBusy(false);
 }
 async function deleteAccount(){
  if(!window.confirm(ar?'سيُحذف حسابك نهائياً. قد تبقى سجلات المعاملات المطلوبة قانونياً. هل تريد المتابعة؟':'Your account will be permanently deleted. Legally required transaction records may remain. Continue?'))return;
  const db=getSupabase();if(!db)return;const {data:{session}}=await db.auth.getSession();if(!session)return;
  setDeleting(true);setMessage('');
  try{
   const response=await fetch('/api/account/delete',{method:'POST',headers:{Authorization:'Bearer '+session.access_token}});
   const data=await response.json() as {deleted?:boolean;error?:string};
   if(!response.ok||!data.deleted){setMessage(data.error||(ar?'تعذر حذف الحساب الآن.':'Could not delete the account right now.'));return;}
   try{localStorage.removeItem('tofahat-market-preferences');localStorage.removeItem('tofahat-interest-signals-v1');}catch{}
   await db.auth.signOut();setUid('');setMessage(ar?'تم حذف الحساب.':'Account deleted.');
  }catch{setMessage(ar?'تعذر الاتصال بخدمة حذف الحساب.':'Could not reach the account deletion service.');}
  finally{setDeleting(false);}
 }
 const convertedCash=conversions.reduce((total,row)=>total+Number(row.cash_amount_piasters||0),0),convertedCredits=conversions.reduce((total,row)=>total+Number(row.credit_amount_piasters||0),0);
 return <main className="wallet-status"><header className="page-heading"><span className="merchant-icon"><Wallet size={22}/></span><div><p className="eyebrow">{ar?'محفظة فوموديل':'FOMODEAL WALLET'}</p><h1>{ar?'المحفظة والتسليم':'Wallet & handover'}</h1></div></header>
  {!uid&&loaded&&<section className="panel wallet-instant-access"><div><p className="eyebrow">{ar?'وصول سريع':'INSTANT ACCESS'}</p><h2>{ar?'أهلاً بك في فوموديل':'Welcome to FomoDeal'}</h2><p className="muted">{ar?'اختر الخدمة التي تريدها، أو افتح حسابك لمتابعة الطلبات والرصيد.':'Choose a service, or open an account to view orders and balances.'}</p></div><div className="wallet-access-actions"><Link className="primary" href="/merchants">{ar?'فعّل متجرك · FomoOS 🏪':'Start your store · FomoOS 🏪'}</Link><Link className="secondary" href="/partner">{ar?'أنشئ بطاقة شريك لمدة ١٢ شهراً 🤝':'Create a 12-month partner card 🤝'}</Link><Link className="secondary" href="/account">{ar?'افتح حساباً لمتابعة الطلبات':'Open an account to track orders'}</Link></div></section>}
  {uid&&<>
   <section className="panel partner-balance-grid"><article><span>{ar?'الرصيد النقدي':'Instant cash balance'}</span><strong>{money(Math.max(0,balances.cash_piasters-convertedCash),locale)}</strong></article>
    <article><span>{ar?'رصيد فوموديل · تنتهي الصلاحية خلال ٦٠ يوماً':'FomoDeal credits · expire after 60 days'}</span><strong>{money(balances.credit_piasters+convertedCredits,locale)}</strong></article>
    <article><span>{ar?'التأمين المتاح':'Available escrow'}</span><strong>{escrow===null?'—':money(escrow,locale)}</strong></article>
   </section>
   <section className="panel fomo-convert"><div><p className="eyebrow"><Zap size={16}/>{ar?'زيادة فورية ١٠٪':'Instant +10% bonus'}</p><h2>{ar?'حوّل رصيدك إلى فوموديل كريدتس':'Convert cash to FomoDeal credits'}</h2><p className="muted">{ar?'رصيد مغلق للاستخدام داخل فوموديل، صالح ٦٠ يوماً. التحويل غير قابل للسحب نقداً.':'Closed-loop marketplace credit, valid for 60 days and not cash-withdrawable.'}</p></div><button className="primary" disabled={busy||balances.cash_piasters<=convertedCash} onClick={()=>void convertCash()}>{ar?'حوّل الآن +١٠٪':'Convert · +10%'}</button></section>
   <section className="panel"><h2>{ar?'تأكيد تسليم الطلب':'Confirm an order handover'}</h2><p className="muted">{ar?'المشتري يصدر رمزاً من ٤ أرقام؛ ويؤكد البائع التسليم عبر الرابط الآمن.':'The buyer issues a 4-digit code; the seller confirms receipt using the secure link.'}</p>
    {incoming?<><p>{ar?'رمز التسليم':'Delivery code'} <strong className="team-venue-code" dir="ltr">{incoming.bagCode.slice(-4)}</strong></p><button className="primary" disabled={busy} onClick={()=>void confirmIncoming()}><Check size={16}/>{ar?'أكد استلام الطلب':'Confirm received'}</button></>:<p className="muted">{ar?'افتح رابط التسليم الذي أرسله المشتري للتحقق من الرمز.':'Open the secure handover link shared by the buyer to verify the code.'}</p>}
   </section>
   <section className="panel wallet-orders"><h2>{ar?'الطلبات':'Orders'}</h2>
    {!orders.length&&<p className="muted">{ar?'لا توجد طلبات بعد.':'No orders yet.'}</p>}
    {orders.map(order=>{const buyer=order.buyer_id===uid,code=issued[order.id],revealed=otpByOrder[order.id];return <article className="wallet-order" key={order.id}>
     <div><strong>{buyer?(ar?'مشترياتك':'Purchase'):(ar?'بيعك':'Sale')}</strong><p className="muted" dir="ltr">{order.id.slice(0,8)} · {order.order_status} · {order.payment_status}</p><strong>{money(buyer?order.buyer_total_due_piasters:order.device_price_piasters,locale)}</strong></div>
     <FomoShieldBadge state={order.fomo_shield_state} ar={ar}/>
     {buyer&&order.fomo_shield_state==='not_started'&&order.order_status==='awaiting_payment'&&<ShippingAddressForm orderId={order.id} listingId={order.listing_id} onSaved={()=>void refresh()}/>}
     {!buyer&&order.fomo_shield_state==='shipment_verified'&&<CreateShipment orderId={order.id}/>}
     {buyer&&['not_started','pending','failed'].includes(order.fomo_shield_state)&&order.order_status==='awaiting_payment'&&<div className="fomo-shield-checkout"><p className="muted">{ar?'يُفوّض مزوّد الدفع المبلغ؛ لا يُحصّل قبل تأكيد رمز التسليم.':'The provider authorizes the amount; capture waits for delivery-code confirmation.'}</p>
      {process.env.NEXT_PUBLIC_FOMO_SHIELD_SANDBOX==='true'&&<label className="fomo-sandbox-switch"><input type="checkbox" checked={shieldMode==='sandbox'} onChange={event=>setShieldMode(event.target.checked?'sandbox':'stripe')}/>{ar?'وضع تجريبي · لا أموال حقيقية':'Sandbox · no real money'}</label>}
      <button className="primary" disabled={busy} onClick={()=>void startShield(order.id)}><ShieldCheck size={16}/>{ar?'ابدأ تفويض درع فوموديل':'Authorize with FomoDeal Shield'}</button></div>}
     {!buyer&&order.fomo_shield_state==='authorized_hold'&&<><p className="muted">{ar?'أرسل الطرد لشركة الشحن قبل ':'Hand the package to the carrier by '}{order.shipment_deadline_at?new Date(order.shipment_deadline_at).toLocaleString(ar?'ar-EG':'en-US'):'—'}</p><FomoShieldShipment orderId={order.id} onSubmitted={()=>void refresh()}/></>}
     {order.fomo_shield_state==='shipment_verified'&&<p className="muted">{ar?'فيديو التجهيز اجتاز الفحص. ننتظر تأكيد شركة الشحن؛ ويظل التفويض قابلاً للإلغاء إذا لم يتم الشحن خلال ٢٤ ساعة.':'Packing video passed. Waiting for a signed carrier scan; the authorization is voided if shipment is not confirmed within 24 hours.'}</p>}
     {buyer&&order.fomo_shield_state==='in_transit'&&<div className="fomo-delivery-code"><p className="muted">{ar?'افتح الصندوق أولاً ثم شارك الرمز مع البائع عند الاستلام.':'Open the package first, then share this code with the seller at handover.'}</p>
       {revealed?<strong className="team-venue-code" dir="ltr">{revealed}</strong>:<button className="secondary" disabled={busy} onClick={()=>void revealCode(order.id)}>{ar?'اعرض رمز التسليم السري':'Reveal secret delivery code'}</button>}</div>}
     {!buyer&&order.fomo_shield_state==='in_transit'&&<div className="fomo-shield-confirm"><label>{ar?'رمز المشتري عند فتح الصندوق':'Buyer code after open-box inspection'}<input className="field" inputMode="numeric" maxLength={4} value={sellerOtp[order.id]||''} onChange={event=>setSellerOtp(value=>({...value,[order.id]:event.target.value.replace(/\D/g,'').slice(0,4)}))}/></label>
       <button className="primary" disabled={busy||(sellerOtp[order.id]||'').length!==4} onClick={()=>void confirmShield(order.id)}><Check size={16}/>{ar?'تحقق وحصّل الدفعة':'Verify & capture payment'}</button></div>}
     {buyer&&order.payment_status==='paid'&&order.order_status==='handover_pending'&&!code&&<button className="primary" disabled={busy} onClick={()=>void issue(order.id)}><ShieldCheck size={16}/>{ar?'أصدر رمز التسليم':'Issue handover code'}</button>}
     {code&&<div className="handover-code"><span>{ar?'رمز التسليم · ٤ أرقام':'4-digit delivery code'}</span><strong dir="ltr">{code.bagCode.slice(-4)}</strong><div className="actions"><button className="secondary" onClick={()=>void copyCode(code)}><Copy size={15}/>{ar?'نسخ':'Copy'}</button><button className="primary" onClick={()=>void shareHandover(code)}>{ar?'أرسل رابط التأكيد للبائع':'Share secure link'}</button></div><small className="muted">{ar?'احتفظ بالرابط حتى يؤكد البائع الاستلام.':'Keep the link until the seller confirms receipt.'}</small></div>}
    </article>;})}
   </section>
   <NeighborhoodLeaderboard/>
   <section className="panel"><h2>{ar?'بطاقة الشريك':'Partner card'}</h2><p className="muted">{ar?'إيرادات الشركاء وسجل الإحالات في لوحة شركاء فوموديل.':'Partner earnings and referral history are available in the partner hub.'}</p><Link className="primary" href="/partners">{ar?'فتح لوحة الشركاء':'Open partner hub'}</Link></section>
   <section className="panel account-delete-section"><h2>{ar?'إعدادات الحساب':'Account settings'}</h2><p className="muted">{ar?'يمكنك طلب حذف الحساب من هنا. قد تحتفظ فوموديل بسجلات المعاملات التي يتطلبها القانون أو حل النزاعات.':'You can request account deletion here. Transaction records required by law or dispute resolution may be retained.'}</p><Link className="secondary" href="/delete-account">{ar?'تعرف على حذف الحساب':'Account deletion details'}</Link><button className="danger-button" disabled={deleting} onClick={()=>void deleteAccount()}>{deleting?(ar?'جارٍ الحذف…':'Deleting…'):(ar?'حذف الحساب نهائياً':'Delete account permanently')}</button></section>
  </>}
  {loaded&&message&&<p className="panel" role="status">{message}</p>}
 </main>;
}
