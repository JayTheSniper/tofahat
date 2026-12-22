/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
'use client';
import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, BellRing, ClipboardList, MessageCircle, PackageCheck, Share2, Store } from 'lucide-react';
import Image from 'next/image';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';

type FaceWallRow={order_id:string;customer_name:string;avatar_url:string|null;product_title:string;amount_piasters:number;currency:'EGP'|'SAR';station:string;created_at:string};
type ServiceRequest={id:string;customer_name:string;avatar_url:string|null;venue_name:string;kind:string;title:string;details:Record<string,string>;status:string;created_at:string};
type SurplusRequest={id:string;customer_name:string;avatar_url:string|null;venue_name:string;title:string;agreed_price_piasters:number;currency:'EGP'|'SAR';status:string;created_at:string};
export function MerchantDailyServices({merchantId,storeName}:{merchantId:string;storeName:string}){
 const ar=useLocale()==='ar';
 const [facewall,setFacewall]=useState<FaceWallRow[]>([]),[requests,setRequests]=useState<ServiceRequest[]>([]),[surplusRequests,setSurplusRequests]=useState<SurplusRequest[]>([]),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [city,setCity]=useState('Cairo'),[wholesaleTitle,setWholesaleTitle]=useState(''),[wholesaleQty,setWholesaleQty]=useState('5'),[wholesaleBudget,setWholesaleBudget]=useState(''),[currency,setCurrency]=useState<'EGP'|'SAR'>('EGP');
 const [blast,setBlast]=useState('');
 const load=useCallback(async()=>{
  const db=getSupabase();if(!db)return;
  const [wall,queue,surplus]=await Promise.all([db.rpc('merchant_live_facewall_v1'),db.rpc('ambient_merchant_requests_v1'),db.rpc('ambient_merchant_surplus_requests_v1')]);
  if(!wall.error)setFacewall((wall.data||[]) as FaceWallRow[]);
  if(!queue.error)setRequests((queue.data||[]) as ServiceRequest[]);
  if(!surplus.error)setSurplusRequests((surplus.data||[]) as SurplusRequest[]);
 },[]);
 useEffect(()=>{
  queueMicrotask(()=>void load());const interval=window.setInterval(()=>void load(),15000);return()=>window.clearInterval(interval);
 },[load]);
 async function updateRequest(id:string,status:'accepted'|'completed'|'cancelled'){
  const db=getSupabase();if(!db)return;setBusy(true);
  const result=await db.rpc('ambient_update_service_request_v1',{p_request:id,p_status:status});
  setMessage(result.error||result.data!==true?(ar?'تعذر تحديث الطلب.':'Could not update the request.'):(ar?'تم تحديث الطلب.':'Request updated.'));
  await load();setBusy(false);
 }
 async function saveStation(row:FaceWallRow,station:string){
  const db=getSupabase();if(!db)return;const value=station.trim();if(!value)return;
  const result=await db.rpc('merchant_set_handover_station_v1',{p_order:row.order_id,p_station:value});
  setMessage(result.error||result.data!==true?(ar?'تعذر تحديث المحطة.':'Could not update the station.'):(ar?'تم تحديث محطة التسليم.':'Handover station updated.'));
  await load();
 }
 async function updateSurplus(id:string,status:'accepted'|'completed'|'cancelled'){
  const db=getSupabase();if(!db)return;setBusy(true);
  const result=await db.rpc('ambient_update_surplus_request_v1',{p_request:id,p_status:status});
  setMessage(result.error||result.data!==true?(ar?'تعذر تحديث طلب التصفية.':'Could not update the surplus request.'):(ar?'تم تحديث الطلب.':'Surplus request updated.'));
  await load();setBusy(false);
 }
 function shareReceipt(row:FaceWallRow){
  const value=new Intl.NumberFormat(ar?'ar-EG':'en-US',{style:'currency',currency:row.currency,maximumFractionDigits:2}).format(row.amount_piasters/100);
  const text=ar?`إيصال FomoDeal · ${row.product_title} · ${value} · رقم الطلب ${row.order_id.slice(0,8)} · تم الدفع.`:`FomoDeal receipt · ${row.product_title} · ${value} · order ${row.order_id.slice(0,8)} · paid.`;
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`,'_blank','noopener,noreferrer');
 }
 async function createWholesale(){
  const db=getSupabase(),budget=Number(wholesaleBudget),quantity=Number(wholesaleQty);
  if(!db||wholesaleTitle.trim().length<2||city.trim().length<2||!Number.isInteger(quantity)||quantity<2||quantity>500||!Number.isFinite(budget)||budget<1||budget*quantity*100>100000000000){setMessage(ar?'أدخل المنتج والكمية والمدينة والميزانية.':'Enter a product, quantity, city, and budget.');return;}
  setBusy(true);const title=`Wholesale lot · ${quantity} × ${wholesaleTitle.trim()}`.slice(0,120);
  const result=await db.rpc('create_buyer_request_v1',{p_title:title,p_category:'electronics',p_city:city.trim(),p_max_price_piasters:Math.round(budget*quantity*100),p_currency:currency});
  if(result.error)setMessage(ar?'تعذر نشر طلب الجملة.':'Could not publish the wholesale request.');
  else{setMessage(ar?'نُشر المزاد العكسي لمدة ٥ دقائق؛ يقبل عروض فيديو لا تتجاوز ١٥ ثانية.':'Reverse auction posted for 5 minutes; seller video offers are limited to 15 seconds.');setWholesaleTitle('');setWholesaleBudget('');}
  setBusy(false);
 }
 async function prepareBlast(){
  const db=getSupabase();if(!db)return;setBusy(true);setMessage('');setBlast('');
  try{
   const {data:{session}}=await db.auth.getSession();
   if(!session){setMessage(ar?'سجّل الدخول أولاً.':'Sign in first.');return;}
   const response=await fetch('/api/agent/local-blast',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'Content-Type':'application/json'},body:JSON.stringify({merchantId,city:city.trim()})});
   const data=await response.json() as {copy?:string;source?:string;error?:string};
   if(!response.ok||!data.copy){setMessage(data.error||(ar?'تعذر تجهيز الإعلان.':'Could not prepare the local update.'));return;}
   setBlast(data.copy);setMessage(data.source==='gemini'?(ar?'جهّز فومو نصاً محلياً بالذكاء الاصطناعي.':'Fomo drafted a local AI update.'):(ar?'جهّز نصاً واقعياً من بيانات المخزون.':'Prepared a factual update from your inventory.'));
   try{if(navigator.share)await navigator.share({title:storeName,text:data.copy});else window.open(`https://wa.me/?text=${encodeURIComponent(data.copy)}`,'_blank','noopener,noreferrer');}catch{}
  }catch{setMessage(ar?'تعذر الاتصال.':'Could not connect.');}finally{setBusy(false);}
 }
 return <section className="merchant-daily-services">
  <section className="merchant-card merchant-facewall"><header className="section-heading"><div><h2><BellRing size={19}/>{ar?'واجهة التسليم المباشر':'Live handoff face-wall'}</h2><p className="muted">{ar?'طلبات مدفوعة بانتظار التسليم فقط · تتحدث كل ١٥ ثانية':'Paid orders awaiting handoff only · refreshes every 15 seconds'}</p></div><span className="merchant-live-pill"><i/>LIVE</span></header>
   {!facewall.length?<p className="muted">{ar?'ستظهر هنا صور العملاء وأسماؤهم ومحطة التسليم بعد تأكيد الدفع.':'Customer photos, names, and stations appear here after payment is confirmed.'}</p>:facewall.map(row=><article className="merchant-facewall-row" key={row.order_id}><div className="merchant-customer"><div className="merchant-avatar">{row.avatar_url?<Image src={row.avatar_url} alt="" width={44} height={44} unoptimized/>:row.customer_name.slice(0,1).toUpperCase()}</div><div><strong>{row.customer_name}</strong><p className="muted">{row.product_title} · {new Intl.NumberFormat(ar?'ar-EG':'en-US',{style:'currency',currency:row.currency}).format(row.amount_piasters/100)}</p></div></div><label className="merchant-station">{ar?'المحطة':'Station'}<input key={row.order_id+row.station} className="field" defaultValue={row.station} aria-label={ar?'رقم محطة التسليم':'Handover station'} onBlur={event=>{if(event.currentTarget.value!==row.station)void saveStation(row,event.currentTarget.value);}}/></label><button className="secondary" onClick={()=>shareReceipt(row)}><MessageCircle size={16}/>{ar?'إيصال واتساب':'WhatsApp receipt'}</button></article>)}
  </section>
  <section className="merchant-card merchant-request-queue"><h2><ClipboardList size={19}/>{ar?'طلبات الطلب الصامت':'Silent service queue'}</h2>{!requests.length?<p className="muted">{ar?'لا توجد طلبات جديدة.':'No new requests.'}</p>:requests.map(request=><article className="merchant-service-request" key={request.id}><div className="merchant-customer"><div className="merchant-avatar">{request.avatar_url?<Image src={request.avatar_url} alt="" width={44} height={44} unoptimized/>:request.customer_name.slice(0,1).toUpperCase()}</div><div><strong>{request.customer_name}</strong><p className="muted">{request.venue_name} · {request.title} · {request.details.note||request.kind}</p>{request.details.appointment_at&&<small className="muted">{ar?'موعد مقترح: ':'Preferred time: '}{new Date(request.details.appointment_at).toLocaleString(ar?'ar-EG':'en-US')}</small>}</div></div><div className="actions">{request.status==='requested'&&<button className="primary" disabled={busy} onClick={()=>void updateRequest(request.id,'accepted')}>{ar?'قبول':'Accept'}</button>}<button className="secondary" disabled={busy} onClick={()=>void updateRequest(request.id,'completed')}><PackageCheck size={15}/>{ar?'جاهز / مكتمل':'Ready / complete'}</button></div></article>)}</section>
  <section className="merchant-card merchant-request-queue"><h2><ClipboardList size={19}/>{ar?'طلبات الطلب الصامت':'Silent service queue'}</h2>{!requests.length?<p className="muted">{ar?'لا توجد طلبات جديدة.':'No new requests.'}</p>:requests.map(request=><article className="merchant-service-request" key={request.id}><div className="merchant-customer"><div className="merchant-avatar">{request.avatar_url?<Image src={request.avatar_url} alt="" width={44} height={44} unoptimized/>:request.customer_name.slice(0,1).toUpperCase()}</div><div><strong>{request.customer_name}</strong><p className="muted">{request.venue_name} · {request.title} · {request.details.note||request.kind}</p>{request.details.appointment_at&&<small className="muted">{ar?'موعد مقترح: ':'Preferred time: '}{new Date(request.details.appointment_at).toLocaleString(ar?'ar-EG':'en-US')}</small>}</div></div><div className="actions">{request.status==='requested'&&<button className="primary" disabled={busy} onClick={()=>void updateRequest(request.id,'accepted')}>{ar?'قبول':'Accept'}</button>}<button className="secondary" disabled={busy} onClick={()=>void updateRequest(request.id,'completed')}><PackageCheck size={15}/>{ar?'جاهز / مكتمل':'Ready / complete'}</button></div></article>)}</section>
  <section className="merchant-card merchant-request-queue"><h2><PackageCheck size={19}/>{ar?'طلبات تصفية ٥٠٪':'50% surplus requests'}</h2><p className="muted">{ar?'يؤكد المتجر المخزون والسعر قبل الدفع.':'Confirm stock and the displayed price before taking payment.'}</p>{!surplusRequests.length?<p className="muted">{ar?'لا توجد طلبات تصفية.':'No surplus requests.'}</p>:surplusRequests.map(item=><article className="merchant-service-request" key={item.id}><div className="merchant-customer"><div className="merchant-avatar">{item.avatar_url?<Image src={item.avatar_url} alt="" width={44} height={44} unoptimized/>:item.customer_name.slice(0,1).toUpperCase()}</div><div><strong>{item.customer_name}</strong><p className="muted">{item.venue_name} · {item.title} · {new Intl.NumberFormat(ar?'ar-EG':'en-US',{style:'currency',currency:item.currency,maximumFractionDigits:2}).format(item.agreed_price_piasters/100)}</p><small className="muted">{item.status}</small></div></div><div className="actions">{item.status==='requested'&&<button className="primary" disabled={busy} onClick={()=>void updateSurplus(item.id,'accepted')}>{ar?'أكد السعر':'Confirm price'}</button>}<button className="secondary" disabled={busy} onClick={()=>void updateSurplus(item.id,'completed')}>{ar?'تم الاستلام':'Picked up'}</button></div></article>)}</section>
  <section className="merchant-card merchant-wholesale"><h2><Store size={19}/>{ar?'مزاد عكسي للجملة':'Wholesale reverse auction'}</h2><p className="muted">{ar?'اطلب كمية من الموردين؛ تتنافس عروض الفيديو لمدة ٥ دقائق.':'Ask suppliers for a quantity. Competing video offers run for five minutes.'}</p><div className="merchant-pos-form"><label>{ar?'المنتج':'Product'}<input className="field" maxLength={95} value={wholesaleTitle} onChange={e=>setWholesaleTitle(e.target.value)}/></label><label>{ar?'الكمية':'Quantity'}<input className="field" type="number" min="2" max="500" value={wholesaleQty} onChange={e=>setWholesaleQty(e.target.value)}/></label><label>{ar?'المدينة':'City'}<input className="field" maxLength={80} value={city} onChange={e=>setCity(e.target.value)}/></label><label>{ar?'الميزانية القصوى للوحدة':'Maximum budget per unit'}<div className="budget-currency"><input className="field" type="number" min="1" step="0.01" value={wholesaleBudget} onChange={e=>setWholesaleBudget(e.target.value)}/><select className="field" value={currency} onChange={e=>setCurrency(e.target.value as 'EGP'|'SAR')}><option>EGP</option><option>SAR</option></select></div></label><button className="primary" disabled={busy} onClick={()=>void createWholesale()}>{ar?'اطلب عروض الموردين':'Invite supplier offers'}</button></div></section>
  <section className="merchant-card merchant-local-blast"><h2><Share2 size={19}/>{ar?'املأ محلي الآن':'Fill local now'}</h2><p className="muted">{ar?'يُنشأ نص من المخزون والمدينة؛ يرسل عبر المشاركة بعد مراجعتك.':'Drafts a city-targeted stock update, then opens the share sheet for your review.'}</p><button className="primary" disabled={busy} onClick={()=>void prepareBlast()}><BadgeCheck size={16}/>{ar?'أنشئ وشارك الإعلان المحلي':'Create and share local update'}</button>{blast&&<p className="merchant-blast-copy">{blast}</p>}{message&&<p role="status" className="muted">{message}</p>}</section>
 </section>;
}
