'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Check, MessageCircle, RefreshCw, ShoppingBag } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { money } from '@/lib/market';
import { useLocale } from './site';

type InventoryItem={id:string;sku:string;title:string;price_piasters:number;quantity:number;currency:'EGP'|'SAR'};
type Sale={id:string;title_snapshot:string;sku_snapshot:string;quantity:number;total_piasters:number;currency:'EGP'|'SAR';created_at:string};
type Lead={id:string;phone_e164:string;purchase_count:number;last_seen_at:string};

export function MerchantSales({merchantId}:{merchantId:string}){
 const locale=useLocale(),ar=locale==='ar';
 const [inventory,setInventory]=useState<InventoryItem[]>([]),[sales,setSales]=useState<Sale[]>([]),[leads,setLeads]=useState<Lead[]>([]);
 const [itemId,setItemId]=useState(''),[quantity,setQuantity]=useState('1'),[phone,setPhone]=useState('');
 const [leadsConsent,setLeadsConsent]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [live,setLive]=useState(false),[notifications,setNotifications]=useState(false);
 const [receiptId,setReceiptId]=useState(''),[receiptPhone,setReceiptPhone]=useState('');
 const notificationRef=useRef(false);
 useEffect(()=>{notificationRef.current=notifications;},[notifications]);

 const refresh=useCallback(async()=>{
  const db=getSupabase();if(!db)return;
  const [inventoryResult,salesResult,leadsResult]=await Promise.all([
   db.from('pos_inventory').select('id,sku,title,price_piasters,quantity,currency').eq('merchant_id',merchantId).gt('quantity',0).order('title').limit(100),
   db.from('merchant_pos_sales').select('id,title_snapshot,sku_snapshot,quantity,total_piasters,currency,created_at').eq('merchant_id',merchantId).order('created_at',{ascending:false}).limit(20),
   db.from('merchant_customer_leads').select('id,phone_e164,purchase_count,last_seen_at').eq('merchant_id',merchantId).order('last_seen_at',{ascending:false}).limit(50)
  ]);
  if(inventoryResult.error||salesResult.error||leadsResult.error){setMessage(ar?'تعذر تحميل سجل المبيعات والعملاء. تأكد من تطبيق ترحيل إيصالات نقاط البيع.':'Could not load sales and opted-in leads. Apply the POS receipts migration first.');return;}
  const items=(inventoryResult.data||[]) as InventoryItem[];
  setInventory(items);setSales((salesResult.data||[]) as Sale[]);setLeads((leadsResult.data||[]) as Lead[]);
  setItemId(current=>current&&items.some(item=>item.id===current)?current:items[0]?.id||'');
 },[ar,merchantId]);

 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  queueMicrotask(()=>void refresh());
  const channel=db.channel('merchant-pos-sales-'+merchantId)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'merchant_pos_sales',filter:'merchant_id=eq.'+merchantId},payload=>{
    const incoming=payload.new as Partial<Sale>;
    if(notificationRef.current&&typeof Notification!=='undefined'&&Notification.permission==='granted'){
     new Notification(ar?'تم تسجيل عملية بيع':'New sale recorded',{body:String(incoming.title_snapshot||'')});
    }
    setMessage(ar?'وصلت عملية بيع جديدة.':'A new sale was recorded.');
    void refresh();
   }).subscribe(status=>setLive(status==='SUBSCRIBED'));
  const backup=window.setInterval(()=>void refresh(),60000);
  return()=>{window.clearInterval(backup);void db.removeChannel(channel);};
 },[ar,merchantId,refresh]);

 const selected=useMemo(()=>inventory.find(item=>item.id===itemId)||null,[inventory,itemId]);
 const normalizedPhone=phone.trim().replace(/[\s().-]/g,'');
 const phoneIsValid=!normalizedPhone||/^\+[1-9]\d{7,14}$/.test(normalizedPhone);
 const shareUrl=receiptId?`https://fomodeal.com/receipt/${receiptId}`:'';
 const whatsappUrl=receiptPhone&&shareUrl?`https://wa.me/${receiptPhone.replace(/\D/g,'')}?text=${encodeURIComponent((ar?'إيصال الضمان الرقمي من المتجر: ':'Digital warranty receipt from the store: ')+shareUrl+' '+(ar?'تابع الأسواق التي تهمك على فوموديل: ':'Follow markets you care about on FomoDeal: ')+'https://fomodeal.com/download')}`:'';

 async function recordSale(){
  if(!selected){setMessage(ar?'أضف كمية للمخزون أولاً.':'Add stock before logging a sale.');return;}
  const count=Number(quantity);
  if(!Number.isInteger(count)||count<1||count>selected.quantity){setMessage(ar?'أدخل كمية متاحة وصحيحة.':'Enter a valid quantity that is in stock.');return;}
  if(!phoneIsValid){setMessage(ar?'استخدم رقم واتساب دولياً مثل ‎+2010…':'Use an international WhatsApp number such as +2010…');return;}
  if(leadsConsent&&!normalizedPhone){setMessage(ar?'أدخل رقم العميل بعد موافقته على رسائل المتجر.':'Enter the customer number after they opt in to store updates.');return;}
  const db=getSupabase();if(!db){setMessage(ar?'الخدمة غير متاحة.':'Service is unavailable.');return;}
  setBusy(true);setMessage('');setReceiptId('');
  try{
   const {data,error}=await db.rpc('merchant_record_pos_sale_v1',{p_inventory_id:selected.id,p_quantity:count,
    p_customer_phone:normalizedPhone||null,p_leads_consent:leadsConsent});
   if(error)throw new Error(error.message);
   const result=data as {sale_id?:string}|null;
   if(!result?.sale_id)throw new Error('Receipt was not created.');
   setReceiptId(result.sale_id);setReceiptPhone(normalizedPhone);setPhone('');setQuantity('1');setLeadsConsent(false);
   setMessage(ar?'تم تسجيل البيع وتحديث المخزون.':'Sale logged and inventory updated.');
   await refresh();
  }catch(error){
   const detail=error instanceof Error?error.message:'';
   setMessage(detail.includes('merchant_record_pos_sale_v1')||detail.includes('schema cache')
    ?(ar?'خدمة الإيصالات تحتاج تطبيق ترحيل قاعدة البيانات.':'Receipts need the POS migration applied.')
    :(ar?'تعذر تسجيل البيع. تحقق من المخزون والاتصال.':'Could not log the sale. Check stock and connection.'));
  }finally{setBusy(false);}
 }

 async function enableNotifications(){
  if(typeof Notification==='undefined'){setMessage(ar?'إشعارات المتصفح غير مدعومة.':'Browser notifications are not supported.');return;}
  const permission=Notification.permission==='default'?await Notification.requestPermission():Notification.permission;
  setNotifications(permission==='granted');
  setMessage(permission==='granted'?(ar?'تم تفعيل تنبيهات المبيعات.':'Sale notifications enabled.'):(ar?'لم يتم تفعيل التنبيهات.':'Notifications were not enabled.'));
 }

 return <section id="merchant-sales" className="merchant-card merchant-sales">
  <header className="section-heading"><div><h2>{ar?'مبيعات وإيصالات المتجر':'Store sales and receipts'}</h2><p className="muted">{ar?'سجّل البيع وشارك إيصال الضمان عبر واتساب مجاناً. تحديث سجل المبيعات لحظي.':'Log a sale and share a free WhatsApp warranty receipt. The sales feed updates in real time.'}</p></div>
   <div className="merchant-sales-tools"><span className={live?'merchant-live-status live':'merchant-live-status'}>{live?'● '+(ar?'مباشر':'Live'):(ar?'جار الاتصال':'Connecting')}</span><button type="button" className="pill" onClick={()=>void enableNotifications()}><Bell size={15}/>{notifications?(ar?'التنبيهات مفعّلة':'Alerts on'):(ar?'فعّل تنبيهات البيع':'Enable sale alerts')}</button></div>
  </header>
  <div className="merchant-sale-form">
   <label>{ar?'المنتج':'Product'}<select className="field" value={itemId} onChange={event=>setItemId(event.target.value)} disabled={!inventory.length}>
    {!inventory.length&&<option value="">{ar?'لا توجد كمية متاحة':'No stock available'}</option>}
    {inventory.map(item=><option key={item.id} value={item.id}>{item.title} · {item.sku} · {money(item.price_piasters,locale)} · {item.quantity} {ar?'متاح':'available'}</option>)}
   </select></label>
   <label>{ar?'الكمية':'Quantity'}<input className="field" type="number" min="1" max={selected?.quantity||1} step="1" value={quantity} onChange={event=>setQuantity(event.target.value)} disabled={!selected}/></label>
   <label>{ar?'رقم واتساب لإرسال الإيصال (اختياري)':'WhatsApp number for receipt (optional)'}<input className="field" type="tel" dir="ltr" autoComplete="tel" placeholder="+2010 1234 5678" value={phone} onChange={event=>setPhone(event.target.value)}/></label>
   <label className="merchant-consent"><input type="checkbox" checked={leadsConsent} onChange={event=>setLeadsConsent(event.target.checked)}/><span>{ar?'وافق العميل على حفظ رقمه ضمن عملاء المتجر لإرسال تحديثات وعروض مستقبلية.':'Customer agreed to save this number in store leads for future updates and offers.'}</span></label>
   <button type="button" className="primary" disabled={busy||!selected||!phoneIsValid} onClick={()=>void recordSale()}><ShoppingBag size={16}/>{busy?(ar?'جارٍ التسجيل…':'Logging…'):(ar?'سجّل البيع وأنشئ الإيصال':'Log sale and create receipt')}</button>
  </div>
  {receiptId&&<section className="merchant-receipt-created" aria-label={ar?'إيصال جديد':'New receipt'}><div><Check size={18}/><strong>{ar?'الإيصال جاهز للمشاركة':'Receipt is ready to share'}</strong></div>
   <a className="secondary" href={shareUrl} target="_blank" rel="noreferrer">{ar?'فتح الإيصال':'Open receipt'}</a>
   {whatsappUrl?<a className="primary" href={whatsappUrl} target="_blank" rel="noreferrer"><MessageCircle size={16}/>{ar?'إرسال عبر واتساب':'Send with WhatsApp'}</a>:<small className="muted">{ar?'أدخل رقم العميل قبل التسجيل لإظهار رابط واتساب.':'Enter a customer number before logging to prepare the WhatsApp link.'}</small>}
  </section>}
  {message&&<p role="status" className="muted">{message}</p>}
  <div className="merchant-sales-feed"><div className="section-heading"><h3>{ar?'آخر المبيعات':'Recent sales'}</h3><button type="button" className="pill" onClick={()=>void refresh()}><RefreshCw size={14}/>{ar?'تحديث':'Refresh'}</button></div>
   {!sales.length?<p className="muted">{ar?'ستظهر المبيعات هنا بعد تسجيلها.':'Logged sales will appear here.'}</p>:sales.map(sale=><article className="merchant-sale-row" key={sale.id}><div><strong>{sale.title_snapshot}</strong><small className="muted" dir="ltr">{sale.sku_snapshot} · {sale.quantity} × {money(Math.round(sale.total_piasters/sale.quantity),locale)} · {new Date(sale.created_at).toLocaleString(ar?'ar-EG':'en-US')}</small></div><strong className="price">{money(sale.total_piasters,locale)}</strong></article>)}
  </div>
  <div className="merchant-leads-feed"><div className="section-heading"><div><h3>{ar?'عملاء وافقوا على تحديثات المتجر':'Customers opted into store updates'}</h3><small className="muted">{ar?'تظهر الأرقام هنا بعد موافقة العميل الصريحة.':'Numbers appear here only after the customer opts in.'}</small></div><strong>{leads.length}</strong></div>
   {!leads.length?<p className="muted">{ar?'لا توجد أرقام موافق عليها بعد.':'No opted-in customer numbers yet.'}</p>:leads.map(lead=><article className="merchant-sale-row" key={lead.id}><div><strong dir="ltr">{lead.phone_e164}</strong><small className="muted">{ar?'مشتريات':'Purchases'}: {lead.purchase_count} · {new Date(lead.last_seen_at).toLocaleDateString(ar?'ar-EG':'en-US')}</small></div><a className="secondary" href={'https://wa.me/'+lead.phone_e164.replace(/\D/g,'')} target="_blank" rel="noreferrer"><MessageCircle size={15}/>{ar?'فتح واتساب':'Open WhatsApp'}</a></article>)}
  </div>
 </section>;
}
