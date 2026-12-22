'use client';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Camera, PackagePlus, Trash2 } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';

type InventoryRow={id:string;sku:string;barcode:string|null;title:string;price_piasters:number;quantity:number;currency:'EGP'|'SAR'};
type Detector={detect:(source:CanvasImageSource)=>Promise<Array<{rawValue:string}>>};
type DetectorConstructor=new(options?:{formats:string[]})=>Detector;
export function MerchantPos({merchantId}:{merchantId:string}){
 const ar=useLocale()==='ar',video=useRef<HTMLVideoElement>(null),stream=useRef<MediaStream|null>(null),frame=useRef<number|null>(null),detecting=useRef(false);
 const [rows,setRows]=useState<InventoryRow[]>([]),[sku,setSku]=useState(''),[barcode,setBarcode]=useState(''),[title,setTitle]=useState(''),[price,setPrice]=useState(''),[quantity,setQuantity]=useState('1'),[currency,setCurrency]=useState<'EGP'|'SAR'>('EGP');
 const [busy,setBusy]=useState(false),[scanning,setScanning]=useState(false),[message,setMessage]=useState('');
 const refresh=useCallback(async()=>{
  const db=getSupabase();if(!db)return;
  const result=await db.from('pos_inventory').select('id,sku,barcode,title,price_piasters,quantity,currency').eq('merchant_id',merchantId).order('updated_at',{ascending:false}).limit(100);
  if(result.error)setMessage(ar?'تعذر تحميل المخزون.':'Could not load inventory.');else setRows((result.data||[]) as InventoryRow[]);
 },[ar,merchantId]);
 useEffect(()=>{queueMicrotask(()=>void refresh());return()=>{if(frame.current!==null)cancelAnimationFrame(frame.current);stream.current?.getTracks().forEach(track=>track.stop());};},[refresh]);
 function stopScanner(){if(frame.current!==null)cancelAnimationFrame(frame.current);frame.current=null;stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;if(video.current)video.current.srcObject=null;setScanning(false);}
 async function scan(){
  const Ctor=(window as Window&{BarcodeDetector?:DetectorConstructor}).BarcodeDetector;
  if(!Ctor||!navigator.mediaDevices?.getUserMedia){setMessage(ar?'المسح غير مدعوم هنا؛ أدخل الباركود يدوياً.':'Camera scanning is unsupported here. Enter the barcode manually.');return;}
  try{
   const detector=new Ctor({formats:['ean_13','ean_8','upc_a','upc_e','code_128','qr_code']});
   stream.current=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   setScanning(true);await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
   if(!video.current){stopScanner();return;}
   video.current.srcObject=stream.current;await video.current.play();setMessage(ar?'وجّه الكاميرا إلى الرمز.':'Point the camera at a barcode.');
   const tick=async()=>{
    if(!video.current||!stream.current)return;
    if(!detecting.current&&video.current.readyState>=2){
     detecting.current=true;
     try{const hits=await detector.detect(video.current);if(hits[0]?.rawValue){setBarcode(hits[0].rawValue);setMessage(ar?'تم التقاط الباركود.':'Barcode captured.');stopScanner();detecting.current=false;return;}}catch{setMessage(ar?'تعذّر قراءة الرمز؛ أدخله يدوياً.':'Could not read that code. Enter it manually.');stopScanner();detecting.current=false;return;}
     detecting.current=false;
    }
    frame.current=requestAnimationFrame(()=>void tick());
   };
   frame.current=requestAnimationFrame(()=>void tick());
  }catch{stopScanner();setMessage(ar?'تعذر فتح الكاميرا. تحقق من إذن المتصفح.':'Could not open the camera. Check browser permission.');}
 }
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();const db=getSupabase(),priceValue=Number(price),qty=Number(quantity);
  if(!db||sku.trim().length<1||title.trim().length<2||!Number.isFinite(priceValue)||priceValue<=0||!Number.isInteger(qty)||qty<0){setMessage(ar?'أكمل بيانات المنتج بقيم صحيحة.':'Enter a valid SKU, name, price, and quantity.');return;}
  setBusy(true);setMessage('');
  const result=await db.from('pos_inventory').upsert({merchant_id:merchantId,sku:sku.trim(),barcode:barcode.trim()||null,title:title.trim(),price_piasters:Math.round(priceValue*100),quantity:qty,currency,updated_at:new Date().toISOString()},{onConflict:'merchant_id,sku'});
  if(result.error)setMessage(ar?'تعذر حفظ المنتج. تحقق من SKU والباركود.':'Could not save the product. Check the SKU and barcode.');
  else{setSku('');setBarcode('');setTitle('');setPrice('');setQuantity('1');setMessage(ar?'تم تحديث مخزون نقطة البيع.':'POS inventory updated.');await refresh();}
  setBusy(false);
 }
 async function remove(row:InventoryRow){const db=getSupabase();if(!db)return;const result=await db.from('pos_inventory').delete().eq('id',row.id).eq('merchant_id',merchantId);if(result.error)setMessage(ar?'تعذر حذف المنتج.':'Could not remove item.');else await refresh();}
 return <section className="merchant-card merchant-pos">
  <h2>{ar?'مخزون نقطة البيع':'POS inventory'}</h2><p className="muted">{ar?'حفظ المنتجات والكميات مرتبط بمتجر حسابك. الأسعار محلية؛ لا يوجد ربط تلقائي لسعر الدولار.':'Inventory and quantities are stored with your merchant account. Prices use local currency; live FX sync is not connected.'}</p>
  <form onSubmit={save} className="merchant-pos-form">
   <label>{ar?'رمز المخزون (SKU)':'SKU'}<input className="field" maxLength={80} required dir="ltr" value={sku} onChange={e=>setSku(e.target.value)}/></label>
   <label>{ar?'اسم المنتج':'Product name'}<input className="field" maxLength={160} required value={title} onChange={e=>setTitle(e.target.value)}/></label>
   <label>{ar?'الباركود':'Barcode'}<input className="field" maxLength={128} dir="ltr" value={barcode} onChange={e=>setBarcode(e.target.value)}/></label>
   {!scanning?<button type="button" className="secondary" onClick={()=>void scan()}><Camera size={16}/>{ar?'مسح بالكاميرا':'Scan with camera'}</button>:<button type="button" className="secondary" onClick={stopScanner}>{ar?'إيقاف المسح':'Stop scanning'}</button>}
   {scanning&&<video ref={video} className="merchant-scan-preview" muted playsInline/>}
   <label>{ar?'السعر':'Price'}<input className="field" type="number" min="0.01" step="0.01" required value={price} onChange={e=>setPrice(e.target.value)}/></label>
   <label>{ar?'العملة':'Currency'}<select className="field" value={currency} onChange={e=>setCurrency(e.target.value as 'EGP'|'SAR')}><option value="EGP">EGP</option><option value="SAR">SAR</option></select></label>
   <label>{ar?'الكمية':'Quantity'}<input className="field" type="number" min="0" step="1" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>
   <button className="primary" disabled={busy}><PackagePlus size={16}/>{ar?'حفظ المنتج':'Save item'}</button>
  </form>
  {message&&<p className="muted" role="status">{message}</p>}
  <div className="merchant-inventory-list">{rows.map(row=><article key={row.id}><div><strong>{row.title}</strong><p className="muted" dir="ltr">{row.sku}{row.barcode?' · '+row.barcode:''} · {row.quantity} {ar?'متاح':'in stock'}</p><p className="price">{new Intl.NumberFormat(ar?'ar':'en-US',{style:'currency',currency:row.currency,maximumFractionDigits:2}).format(row.price_piasters/100)}</p></div><button type="button" className="pill" aria-label={(ar?'حذف ':'Remove ')+row.title} onClick={()=>void remove(row)}><Trash2 size={16}/></button></article>)}</div>
 </section>;
}
