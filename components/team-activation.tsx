'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Check, Copy, MapPin, ShieldCheck, Store } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { PhoneAuth } from './phone-auth';
import { qrDataUrl, venueCheckInQrDataUrl } from '@/lib/venue-qr';

type UserState={id:string;phone:string;phone_confirmed_at:string|null};
type Result={activation_id:string;venue_code:string;commission_valid_until:string|null;already_active:boolean};
const agreementVersion='merchant-digital-v1';

export function TeamActivationWizard({memberCode}:{memberCode:string}){
 const ar=useLocale()==='ar';
 const [user,setUser]=useState<UserState|null>(null),[store,setStore]=useState(''),[city,setCity]=useState('');
 const [category,setCategory]=useState('cafe'),[coords,setCoords]=useState<{latitude:number;longitude:number;accuracy:number}|null>(null);
 const [consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [result,setResult]=useState<Result|null>(null);
 useEffect(()=>{const db=getSupabase();if(!db)return;void db.auth.getSession().then(({data})=>setUser(data.session?.user as UserState||null));
  const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>setUser(session?.user as UserState||null));
  return()=>subscription.unsubscribe();},[]);
 function locate(){
  setMessage('');
  if(!navigator.geolocation){setMessage(ar?'المتصفح لا يدعم تحديد الموقع.':'This browser does not support location.');return;}
  navigator.geolocation.getCurrentPosition(position=>{
   const accuracy=Math.max(1,Math.round(position.coords.accuracy));
   if(accuracy>1000){setMessage(ar?'دقة الموقع منخفضة؛ جرّب من داخل المتجر أو استخدم شبكة أدق.':'GPS accuracy is too low. Try from inside the store.');return;}
   setCoords({latitude:position.coords.latitude,longitude:position.coords.longitude,accuracy});
   setMessage(ar?'تم تأكيد موقع المتجر.':'Store location confirmed.');
  },()=>setMessage(ar?'تعذر تحديد الموقع. اسمح للموقع أو حاول مجدداً.':'Location was unavailable. Allow location and try again.'),
   {enableHighAccuracy:true,maximumAge:0,timeout:10000});
 }
 async function activate(){
  if(!user||!user.phone_confirmed_at){setMessage(ar?'تحقق من رقم الهاتف برمز OTP أولاً.':'Verify your phone with an OTP first.');return;}
  if(!store.trim()||!city.trim()||!coords||!consent){setMessage(ar?'أكمل بيانات المتجر والموقع ووافق على الاتفاقية.':'Enter the store details, confirm GPS, and accept the agreement.');return;}
  const db=getSupabase();if(!db){setMessage(ar?'الخدمة غير متاحة الآن.':'Service is unavailable.');return;}
  const {data:{session}}=await db.auth.getSession();if(!session){setMessage(ar?'انتهت الجلسة؛ سجّل الدخول مجدداً.':'Your session expired. Sign in again.');return;}
  setBusy(true);setMessage('');
  try{
   const response=await fetch('/api/team/activate',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
    body:JSON.stringify({memberCode,storeName:store,city,category,latitude:coords.latitude,longitude:coords.longitude,accuracy:coords.accuracy,
     agreementVersion,agreementAccepted:consent})});
   const data=await response.json() as {activation?:Result;error?:string};
   if(!response.ok||!data.activation){setMessage(data.error||(ar?'تعذر تفعيل المتجر.':'Could not activate the store.'));return;}
   setResult(data.activation);setMessage(ar?'تم تفعيل المتجر وربط سجل العمولة.':'Store activated and linked to the commission ledger.');
  }catch{setMessage(ar?'تعذر الاتصال بالخادم.':'Could not reach the server.');}
  finally{setBusy(false);}
 }
 const partnerReferralUrl=`https://fomodeal.com/?ref=${encodeURIComponent(memberCode)}`;
 async function copyVenueCode(){if(!result)return;try{await navigator.clipboard.writeText(result.venue_code);setMessage(ar?'تم نسخ رمز QR.':'QR check-in code copied.');}catch{setMessage(result.venue_code);}}
 async function copyReferralLink(){try{await navigator.clipboard.writeText(partnerReferralUrl);setMessage(ar?'تم نسخ رابط الشريك.':'Partner referral link copied.');}catch{setMessage(partnerReferralUrl);}}
 async function shareReferralLink(){
  try{if(navigator.share)await navigator.share({title:'FomoDeal partner link',url:partnerReferralUrl});else await copyReferralLink();}
  catch{setMessage(ar?'تم إلغاء المشاركة أو تعذر فتحها.':'Sharing was cancelled or unavailable.');}
 }
 const phoneVerified=!!user?.phone_confirmed_at;
 return <main className="team-activation-page">
  <header className="page-heading"><span className="merchant-icon"><Store size={22}/></span><div><p className="eyebrow">{ar?'تفعيل فريق فوموديل':'FOMODEAL FIELD TEAM'}</p><h1>{ar?'تفعيل المتجر':'Activate a store'}</h1></div></header>
  <p className="muted">{ar?'مع ممثل فوموديل ورمز تحقق الهاتف، يستغرق الإعداد عادةً نحو دقيقة.':'With your FomoDeal representative and a verified phone, setup usually takes about a minute.'}</p>
  <section className="panel team-partner-referral">
   <div><p className="eyebrow">{ar?'رابط الشريك المعتمد':'VERIFIED PARTNER LINK'}</p><h2>{ar?'شريك معتمد لدى فوموديل':'Verified FomoDeal partner'}</h2>
    <p className="muted">{ar?'إحالة المتجر صالحة لمدة ١٢ شهراً. تبدأ نافذة العمولة من أول طلب مدفوع ومؤكد التسليم.':'Store attribution is valid for 12 months. The commission window starts with the first paid, verified handover.'}</p>
    <code className="team-referral-url" dir="ltr">{partnerReferralUrl}</code>
    <div className="actions"><button type="button" className="secondary" onClick={()=>void copyReferralLink()}><Copy size={16}/>{ar?'نسخ الرابط':'Copy link'}</button><button type="button" className="primary" onClick={()=>void shareReferralLink()}>{ar?'مشاركة الرابط':'Share link'}</button></div>
   </div>
   <Image className="team-partner-qr" src={qrDataUrl(partnerReferralUrl)} alt={ar?'رمز QR لإحالة الشريك':'Partner referral QR code'} width={176} height={176} unoptimized/>
  </section>
  <ol className="team-activation-steps"><li className={phoneVerified?'done':''}>{ar?'١ · تحقق OTP':'1 · OTP'}</li><li className={coords?'done':''}>{ar?'٢ · الموقع':'2 · GPS'}</li><li className={result?'done':''}>{ar?'٣ · الاتفاقية':'3 · Agreement'}</li></ol>
  {!phoneVerified?<section className="panel team-step"><h2>{ar?'تحقق من هاتف مالك المتجر':'Verify the store owner’s phone'}</h2><p className="muted">{ar?'تُحفظ الموافقة بعد نجاح رمز الهاتف فقط.':'The merchant agreement is recorded only after a successful phone OTP.'}</p><PhoneAuth allowSignup/></section>:null}
  {phoneVerified&&!result&&<>
   <section className="panel team-step"><h2>{ar?'١ · بيانات المتجر والموقع':'1 · Store details and location'}</h2>
    <label>{ar?'اسم المتجر':'Store name'}<input className="field" maxLength={100} value={store} onChange={e=>setStore(e.target.value)}/></label>
    <label>{ar?'المدينة':'City'}<input className="field" maxLength={80} value={city} onChange={e=>setCity(e.target.value)}/></label>
    <label>{ar?'نوع النشاط':'Business type'}<select className="field" value={category} onChange={e=>setCategory(e.target.value)}>
     <option value="cafe">{ar?'مقهى':'Cafe'}</option><option value="restaurant">{ar?'مطعم':'Restaurant'}</option><option value="barbershop">{ar?'حلاق':'Barbershop'}</option><option value="pharmacy">{ar?'صيدلية':'Pharmacy'}</option><option value="retail">{ar?'متجر':'Retail store'}</option>
    </select></label>
    <button type="button" className="secondary" onClick={locate}><MapPin size={17}/>{coords?(ar?'تحديث موقع GPS':'Refresh GPS'): (ar?'تأكيد موقع GPS':'Confirm store GPS')}</button>
    {coords&&<p className="muted" role="status">{ar?'دقة الموقع':'GPS accuracy'}: ±{coords.accuracy}m · {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}</p>}
    <p className="muted">{ar?'المتصفح لا يسمح بقراءة BSSID أو إثبات شبكة Wi‑Fi. نربط المتجر بموقع GPS ورمز QR آمن بدلاً من ذلك.':'Browsers cannot read Wi‑Fi BSSID. Store binding uses GPS plus a unique QR check-in code instead.'}</p>
   </section>
   <section className="panel team-step"><h2>{ar?'٢ · الاتفاقية الرقمية':'2 · Merchant digital agreement'}</h2>
    <p>{ar?'يقر مالك المتجر بصحة بيانات النشاط والموقع، وبأن العروض والمخزون والأسعار دقيقة. يُربط ممثل فوموديل بالمتجر عند التفعيل؛ وتبدأ مدة العمولة البالغة ١٢ شهراً من أول معاملة مدفوعة ومؤكدة التسليم، ولا تُسجّل العمولة إلا بعد إتمام الدفع والتسليم. لا يغيّر هذا الاتفاق حقوق المستهلك الإلزامية.':'The merchant confirms the store and location details are accurate and that its offers, inventory, and prices are truthful. The FomoDeal representative is linked at activation; the 12-month commission period starts with the first paid, verified handover. Commissions post only after payment and handover are complete. Mandatory consumer rights remain in force.'}</p>
    <label className="team-agreement-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>{ar?'أوافق على اتفاقية التاجر وإخلاء المسؤولية، بعد التحقق من هاتفي برمز OTP.':'I accept the merchant agreement and disclaimer after verifying my phone by OTP.'}</span></label>
    <button className="primary" disabled={busy||!coords||!consent} onClick={()=>void activate()}><ShieldCheck size={17}/>{busy?(ar?'جارٍ التفعيل…':'Activating…'):(ar?'فعّل المتجر':'Activate store')}</button>
   </section>
  </>}
  {result&&<section className="panel team-activation-success"><Check size={24}/><h2>{ar?'تم التفعيل':'Store activated'}</h2><p>{ar?'امسح QR لتسجيل الوصول قرب المتجر':'Scan this QR to check in at the store'}</p>
   <Image className="team-venue-qr" src={venueCheckInQrDataUrl(result.venue_code)} alt={ar?'رمز QR لتسجيل المتجر':'Store check-in QR code'} width={256} height={256} unoptimized/>
   <strong className="team-venue-code" dir="ltr">{result.venue_code}</strong><button className="secondary" onClick={()=>void copyVenueCode()}><Copy size={16}/>{ar?'نسخ رمز المتجر':'Copy store code'}</button>
   <p className="muted">{ar?'شريك معتمد لدى فوموديل · يبدأ سجل العمولة من أول طلب مؤكد، وصلاحية الإحالة ١٢ شهراً.':'Verified FomoDeal partner · attribution is valid for 12 months from the first confirmed order.'}</p>
   <a className="pill" href={'/ambient?code='+encodeURIComponent(result.venue_code)}>{ar?'افتح صفحة العروض المحلية':'Open nearby offers'}</a>
  </section>}
  {message&&<p className="panel" role="status">{message}</p>}
 </main>;
}
