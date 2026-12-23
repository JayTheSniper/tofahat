'use client';
import { useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabase';
import type { ShippingAddress } from '@/lib/providers/shipping';
import { useLocale } from './site';
import { useRegion } from './regional-settings';

async function headers(){
 const db=getSupabase();if(!db)return null;
 const {data:{session}}=await db.auth.getSession();
 return session?{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'}:null;
}
export function ShippingAddressForm({orderId,listingId,onSaved}:{orderId:string;listingId:string;onSaved:()=>void}){
 const ar=useLocale()==='ar',region=useRegion();
 const [address,setAddress]=useState<ShippingAddress>({name:'',phone:'',email:'',country:'',city:'',district:'',street:''});
 const [available,setAvailable]=useState(false),[saved,setSaved]=useState(false),[editing,setEditing]=useState(false),[remember,setRemember]=useState(true);
 const [quote,setQuote]=useState<{amountMinor:number;currency:string}|null>(null),[tax,setTax]=useState<{amountMinor:number;currency:string;rateBasisPoints:number}|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
  let active=true;
  void headers().then(async h=>{
   if(!h)return;const r=await fetch('/api/checkout/address?orderId='+orderId,{headers:h});
   if(!r.ok)return;const data=await r.json() as {available:boolean;address:ShippingAddress|null;orderQuote:{amountMinor:number;currency:string}|null;name:string;phone:string;email:string};
   if(!active)return;
   setAvailable(data.available);setSaved(!!data.orderQuote);setQuote(data.orderQuote);
   setAddress(data.address||{name:data.name,phone:data.phone,email:data.email,country:region?.region||'',city:region?.city||'',district:'',street:''});
  }).catch(()=>{});
  return ()=>{active=false;};
 },[orderId,region]);
 function change(key:keyof ShippingAddress,value:string){setAddress(a=>({...a,[key]:value}));setQuote(null);setTax(null);setMessage('');}
 async function check(){
  const h=await headers();if(!h)return;setBusy(true);setMessage('');
  try{const r=await fetch('/api/checkout/quote',{method:'POST',headers:h,body:JSON.stringify({listingId,address})});
   const data=await r.json() as {shipping?:{amountMinor:number;currency:string}|null;tax?:{amountMinor:number;currency:string;rateBasisPoints:number}|null};
   if(!r.ok||!data.shipping)throw Error();setQuote(data.shipping);setTax(data.tax||null);
  }catch{setMessage(ar?'تعذر حساب الشحن لهذا العنوان.':'No shipping quote is available for this address.');}
  finally{setBusy(false);}
 }
 async function save(){
  const h=await headers();if(!h||!quote)return;setBusy(true);
  try{const r=await fetch('/api/checkout/address',{method:'POST',headers:h,
   body:JSON.stringify({orderId,address,remember,expectedMinor:quote.amountMinor})});
   if(!r.ok)throw Error();setSaved(true);setEditing(false);setMessage(ar?'أُضيف الشحن إلى الطلب.':'Shipping added to your order.');onSaved();
  }catch{setQuote(null);setMessage(ar?'تعذر الحفظ. أعد حساب الشحن.':'Could not save. Request a new quote.');}
  finally{setBusy(false);}
 }
 if(!available)return null;
 return <section className="panel commerce-checkout">
  <strong>{ar?'عنوان التوصيل':'Delivery address'}</strong>
  {saved&&!editing?<><p>{address.city} · {address.district} · {address.street}</p><p>{ar?'شحن مضاف':'Shipping included'} · {quote&&((quote.amountMinor/100)+' '+quote.currency)}</p>
   <button className="secondary" onClick={()=>setEditing(true)}>{ar?'تعديل':'Edit'}</button></>:<>
   {([['name',ar?'الاسم':'Name'],['phone',ar?'الهاتف':'Phone'],['email',ar?'البريد':'Email'],['country',ar?'رمز الدولة':'Country code'],
    ['city',ar?'المدينة':'City'],['district',ar?'الحي':'District'],['street',ar?'العنوان التفصيلي':'Street address']] as const).map(([key,label])=>
    <label key={key}>{label}<input className="field" value={address[key]} onChange={e=>change(key,e.target.value)}/></label>)}
   <label><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/> {ar?'احفظ لطلباتي القادمة':'Save for future orders'}</label>
   {quote?<><p>{ar?'تكلفة الشحن':'Shipping charge'} · {(quote.amountMinor/100).toFixed(2)} {quote.currency}</p>
    {tax&&<p className="tax-estimate-note">{ar?`تقدير ضريبة القيمة المضافة المرجعي (${tax.rateBasisPoints/100}٪): ${(tax.amountMinor/100).toFixed(2)} ${tax.currency}. لا يُضاف إلى الإجمالي تلقائياً؛ يحدّد البائع المسجّل ضريبياً المبلغ النهائي في الفاتورة.`:`Indicative VAT reference (${tax.rateBasisPoints/100}%): ${(tax.amountMinor/100).toFixed(2)} ${tax.currency}. It is not added automatically; the registered seller confirms the final invoice amount.`}</p>}
    <button className="primary" disabled={busy} onClick={()=>void save()}>{ar?'أكد الشحن وأضفه للطلب':'Confirm shipping & add to order'}</button></>:
    <button className="secondary" disabled={busy} onClick={()=>void check()}>{ar?'احسب الشحن':'Calculate shipping'}</button>}
  </>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
export function CreateShipment({orderId}:{orderId:string}){
 const ar=useLocale()==='ar';const [available,setAvailable]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;void headers().then(async h=>{
  if(!h)return;const r=await fetch('/api/shipping/create?orderId='+orderId,{headers:h});
  const data=await r.json() as {available:boolean};if(active)setAvailable(data.available);
 }).catch(()=>{});return ()=>{active=false;};},[orderId]);
 async function create(){
  const h=await headers();if(!h)return;setBusy(true);
  try{const r=await fetch('/api/shipping/create',{method:'POST',headers:h,body:JSON.stringify({orderId})});
   const data=await r.json() as {reference?:string;tracking?:string;error?:string};
   if(!r.ok)throw Error(data.error);setMessage((ar?'مرجع الشحنة':'Shipment reference')+' · '+(data.tracking||data.reference));setAvailable(false);
  }catch{setMessage(ar?'تعذر إنشاء الشحنة. راجع الحالة قبل إعادة المحاولة.':'Shipment could not be created. Check its status before retrying.');}
  finally{setBusy(false);}
 }
 return <>{available&&<button className="secondary" disabled={busy} onClick={()=>void create()}>{ar?'أنشئ شحنة لدى الناقل':'Create carrier shipment'}</button>}
  {message&&<p role="status">{message}</p>}</>;
}
