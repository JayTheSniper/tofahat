'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Camera, Check, ChevronRight, Images, RotateCcw, Sparkles, Store, Trash2, Upload } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { CompactSignIn } from './compact-sign-in';
import { ShareButton } from './share-button';
import { useLocale } from './site';
import { useRegion } from './regional-settings';
import { getSupabase } from '@/lib/supabase';
import { clearReferral } from '@/lib/referral';
import { categoryNames, marketCategories } from '@/lib/market-categories';
import { launchConditions, launchLimit, launchPromoDefault, launchStoreDetails, type LaunchCondition, type LaunchMode } from '@/lib/launchpad';
import type { Appraisal } from '@/lib/appraisal';

type Draft={id:string;file:File;preview:string;title:string;category:string;condition:LaunchCondition;price:string;notes:string;mode:LaunchMode;state:'analyzing'|'ready'|'error'|'published';listingId?:string;auctionStarted?:boolean};
type StoreDetails={name:string;city:string;phone:string};
const conditionLabels:Record<LaunchCondition,{ar:string;en:string}>={
 like_new:{ar:'كالجديد',en:'Like new'},
 good:{ar:'جيد',en:'Good'},fair:{ar:'مستعمل',en:'Fair'},unknown:{ar:'غير محدد',en:'Unknown'}
};
function referral(value:string|null){
 const code=(value||'').trim().toLowerCase();
 return /^[a-z0-9][a-z0-9._-]{2,63}$/.test(code)?code:'';
}
function position():Promise<GeolocationPosition>{
 return new Promise((resolve,reject)=>{
  if(!navigator.geolocation){reject(Error('Location unavailable'));return;}
  navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:12000,maximumAge:60000});
 });
}
async function photoForUpload(file:File):Promise<File>{
 if(!file.type.startsWith('image/'))throw Error('Choose an image');
 let bitmap:ImageBitmap;
 try{bitmap=await createImageBitmap(file);}catch{
  if(['image/jpeg','image/png','image/webp'].includes(file.type)&&file.size<=3*1024*1024)return file;
  throw Error('Unsupported photo');
 }
 try{
  const scale=Math.min(1,1500/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext('2d');if(!context)throw Error('Image processing unavailable');
  context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Image conversion failed')),'image/jpeg',.84));
  if(blob.size>4*1024*1024)throw Error('Image too large');
  return new File([blob],'product.jpg',{type:'image/jpeg'});
 }finally{bitmap.close();}
}

export function InstantLaunchpad(){
 const locale=useLocale(),ar=locale==='ar',router=useRouter(),region=useRegion();
 const [step,setStep]=useState<1|2|3>(1),[session,setSession]=useState<Session|null>(null),[sessionReady,setSessionReady]=useState(false);
 const [store,setStore]=useState<StoreDetails>({name:'',city:'',phone:''}),[dial,setDial]=useState('+20');
 const [ref,setRef]=useState(''),[kiosk,setKiosk]=useState(false),[lockedRef,setLockedRef]=useState(false);
 const [promo,setPromo]=useState(launchPromoDefault),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false);
 const [message,setMessage]=useState(''),[avatar,setAvatar]=useState<File|null>(null),[avatarPreview,setAvatarPreview]=useState('');
 const [mode,setMode]=useState<LaunchMode>('auction'),[drafts,setDrafts]=useState<Draft[]>([]);
 const [promoApplied,setPromoApplied]=useState(''),[failedPublish,setFailedPublish]=useState(false);
 const draftRef=useRef<Draft[]>([]),edits=useRef(new Map<string,Set<string>>()),queue=useRef<string[]>([]),working=useRef(0);
 const camera=useRef<HTMLInputElement>(null),gallery=useRef<HTMLInputElement>(null),logo=useRef<HTMLInputElement>(null);
 const avatarUrl=useRef(''),cityEdited=useRef(false),dialEdited=useRef(false),mounted=useRef(true);
 const update=useCallback((fn:(items:Draft[])=>Draft[])=>{
  const next=fn(draftRef.current);draftRef.current=next;if(mounted.current)setDrafts(next);
 },[]);
 useEffect(()=>{
  mounted.current=true;
  const params=new URLSearchParams(window.location.search),isKiosk=params.get('kiosk')==='1';
  let code=referral(params.get('ref'));
  try{
   if(isKiosk){const saved=referral(sessionStorage.getItem('fomo-kiosk-ref'));code=saved||code;if(code)sessionStorage.setItem('fomo-kiosk-ref',code);}
  }catch{}
  queueMicrotask(()=>{setKiosk(isKiosk);setRef(code);setLockedRef(isKiosk&&!!code);});
  const db=getSupabase();
  if(!db){queueMicrotask(()=>setSessionReady(true));}
  else{
   void db.auth.getSession().then(({data})=>{if(mounted.current){setSession(data.session);setSessionReady(true);}});
   const {data:{subscription}}=db.auth.onAuthStateChange((_event,next)=>{setSession(next);setSessionReady(true);});
   return ()=>{mounted.current=false;subscription.unsubscribe();for(const d of draftRef.current)URL.revokeObjectURL(d.preview);if(avatarUrl.current)URL.revokeObjectURL(avatarUrl.current);};
  }
  return ()=>{mounted.current=false;for(const d of draftRef.current)URL.revokeObjectURL(d.preview);if(avatarUrl.current)URL.revokeObjectURL(avatarUrl.current);};
 },[]);
 useEffect(()=>{
  if(!region)return;
  queueMicrotask(()=>{
   if(region.city&&!cityEdited.current)setStore(s=>({...s,city:region.city}));
   if(!dialEdited.current)setDial(region.region==='SA'?'+966':region.region==='AE'?'+971':'+20');
  });
 },[region]);
 function patch(id:string,changes:Partial<Draft>){update(items=>items.map(d=>d.id===id?{...d,...changes}:d));}
 function edit(id:string,key:keyof Draft,value:string){
  const fields=edits.current.get(id)||new Set<string>();fields.add(key);edits.current.set(id,fields);
  patch(id,{[key]:value} as Partial<Draft>);
 }
 async function analyze(id:string){
  const original=draftRef.current.find(d=>d.id===id);if(!original)return;
  try{
   const file=await photoForUpload(original.file);
   if(!draftRef.current.some(d=>d.id===id))return;
   patch(id,{file});
   const form=new FormData();form.set('image',file);form.set('locale',locale);
   const response=await fetch('/api/agent/valuate',{method:'POST',body:form,signal:AbortSignal.timeout(20000)});
   const result=await response.json() as {appraisal?:Appraisal};
   if(!response.ok||!result.appraisal)throw Error('Estimate unavailable');
   const a=result.appraisal,manual=edits.current.get(id)||new Set<string>();
   const condition:LaunchCondition=a.grade==='A+'?'like_new':a.grade==='A'?'good':a.grade==='B'?'fair':'unknown';
   patch(id,{...(!manual.has('title')?{title:a.title}:{}),...(!manual.has('category')?{category:marketCategories.some(c=>c===a.category)?a.category:'electronics'}:{}),
    ...(!manual.has('condition')?{condition}:{}),...(!manual.has('price')&&a.priceEgp?{price:String(a.priceEgp)}:{}),
    ...(!manual.has('notes')?{notes:a.notes}:{}),state:'ready'});
  }catch{patch(id,{state:'error'});}
 }
 function pump(){
  while(working.current<4&&queue.current.length){
   const id=queue.current.shift()!;working.current++;
   void analyze(id).finally(()=>{working.current--;pump();});
  }
 }
 function addFiles(files:FileList|File[]|null){
  if(!files?.length)return;
  const remaining=launchLimit-draftRef.current.length;
  const selected=Array.from(files).filter(f=>f.type.startsWith('image/')&&f.size>0&&f.size<=30*1024*1024).slice(0,remaining);
  if(!selected.length){setMessage(ar?'اختر صوراً حتى ٣٠ ميغابايت، بحد أقصى ١٠ منتجات.':'Choose images up to 30 MB, maximum 10 products.');return;}
  const added=selected.map(file=>({id:'launch-'+crypto.randomUUID(),file,preview:URL.createObjectURL(file),title:'',category:'electronics',
   condition:'unknown' as LaunchCondition,price:'',notes:'',mode,state:'analyzing' as const}));
  update(items=>[...items,...added]);queue.current.push(...added.map(d=>d.id));setMessage('');pump();
 }
 function remove(id:string){
  const d=draftRef.current.find(x=>x.id===id);if(d)URL.revokeObjectURL(d.preview);
  edits.current.delete(id);update(items=>items.filter(x=>x.id!==id));
 }
 async function selectLogo(file?:File){
  if(!file)return;
  try{
   const converted=await photoForUpload(file);
   if(avatarUrl.current)URL.revokeObjectURL(avatarUrl.current);
   avatarUrl.current=URL.createObjectURL(converted);setAvatarPreview(avatarUrl.current);setAvatar(converted);setMessage('');
  }catch{setMessage(ar?'تعذر قراءة صورة الشعار.':'Could not read the logo image.');}
 }
 function nextStore(){
  const phone=dial+store.phone.replace(/[^0-9٠-٩]/g,'').replace(/^[0٠]/,'');
  if(!launchStoreDetails({...store,phone,agreement:true})){setMessage(ar?'أكمل اسم المتجر والمدينة ورقم الهاتف.':'Enter the store name, city and phone number.');return;}
  setMessage('');setStep(2);
 }
 async function setup(){
  const db=getSupabase();
  if(!db||!session||!consent||busy)return;
  const phone=dial+store.phone.replace(/[^0-9٠-٩]/g,'').replace(/^[0٠]/,'');
  if(!launchStoreDetails({...store,phone,agreement:consent})){setStep(1);return;}
  setBusy(true);setMessage('');
  try{
   if(kiosk&&ref)try{sessionStorage.setItem('fomo-kiosk-ref',ref);setLockedRef(true);}catch{}
   if(ref){
    const partner=await db.rpc('apply_referral_code_v1',{p_code:ref});
    if(partner.error||!partner.data){
     if(!session.user.phone_confirmed_at){setMessage(ar?'رمز ممثل الميدان يحتاج حساباً موثّق الهاتف وموقع GPS. سجّل الدخول برقم الهاتف ثم أعد المحاولة.':'Field rep attribution needs a phone-verified account and GPS. Sign in by phone, then retry.');return;}
     let loc:GeolocationPosition;
     try{loc=await position();}catch{setMessage(ar?'اسمح بتحديد الموقع لربط المتجر بممثل الميدان.':'Allow location to link the store to the field representative.');return;}
     const response=await fetch('/api/team/activate',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
      body:JSON.stringify({memberCode:ref,storeName:store.name,city:store.city,category:'retail',latitude:loc.coords.latitude,
       longitude:loc.coords.longitude,accuracy:Math.max(1,Math.round(loc.coords.accuracy)),agreementVersion:'merchant-digital-v1',agreementAccepted:true})});
     if(!response.ok){setMessage(ar?'تعذر ربط رمز الشريك أو تأكيد موقع المتجر. راجع الرمز وحاول مجدداً.':'Could not link the referral or confirm the store location. Check the code and retry.');return;}
    }
   }
   let avatarPublic='';
   if(avatar){
    const path=session.user.id+'/launch-logo.jpg';
    const upload=await db.storage.from('profile-photos').upload(path,avatar,{upsert:true,contentType:avatar.type});
    if(upload.error){setMessage(ar?'تعذر رفع شعار المتجر. حاول مجدداً.':'Could not upload the store logo. Please retry.');return;}
    avatarPublic=db.storage.from('profile-photos').getPublicUrl(path).data.publicUrl+'?v='+Date.now();
   }
   const response=await fetch('/api/merchant/launch',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
    body:JSON.stringify({...store,phone,agreement:consent,avatarUrl:avatarPublic,promo})});
   const data=await response.json() as {promoApplied?:string|null;error?:string};
   if(!response.ok){setMessage(data.error||(ar?'تعذر حفظ المتجر.':'Could not save the store.'));return;}
   setPromoApplied(data.promoApplied||'');setStep(3);
   setMessage(promo&&!data.promoApplied?(ar?'رمز العرض غير نشط أو غير ممول حالياً. يمكنك المتابعة دون العرض.':'The promotion is not active or funded yet. You can continue without it.'):'');
   window.setTimeout(()=>camera.current?.click(),0);
  }catch{setMessage(ar?'تعذر إكمال إعداد المتجر. حاول مجدداً.':'Store setup could not be completed. Please retry.');}
  finally{setBusy(false);}
 }
 async function publish(){
  if(!session||busy)return;
  const pending=draftRef.current.filter(d=>d.state!=='published');
  if(draftRef.current.length<3||!pending.length||pending.some(d=>d.state==='analyzing'||d.title.trim().length<2||!Number.isFinite(Number(d.price))||Number(d.price)<1)){
   setMessage(ar?'راجع أسماء المنتجات وأسعارها وانتظر اكتمال التقدير.':'Review product names and prices, and wait for estimates to finish.');return;
  }
  setBusy(true);setMessage('');setFailedPublish(false);
  let failures=0;
  async function publishOne(d:Draft){
   try{
    const form=new FormData();form.set('image',d.file);form.set('locale',locale);
    form.set('details',JSON.stringify({sku:d.id,title:d.title,category:d.category,condition:d.condition,price:Number(d.price),notes:d.notes,mode:d.mode,city:store.city}));
    const response=await fetch('/api/merchant/launch/items',{method:'POST',headers:{Authorization:'Bearer '+session!.access_token},body:form});
    const result=await response.json() as {listingId?:string;auctionStarted?:boolean};
    if(!response.ok||!result.listingId)throw Error('Publish failed');
    patch(d.id,{state:'published',listingId:result.listingId,auctionStarted:result.auctionStarted});
   }catch{failures++;}
  }
  for(let i=0;i<pending.length;i+=3)await Promise.all(pending.slice(i,i+3).map(publishOne));
  setBusy(false);
  if(failures){setFailedPublish(true);setMessage(ar?'نُشرت بعض المنتجات. أعد المحاولة للمنتجات المتبقية.':'Some products were published. Retry the remaining products.');return;}
  const pendingIds=draftRef.current.filter(d=>d.mode!=='fixed'&&!d.auctionStarted).map(d=>d.listingId).filter(Boolean);
  try{sessionStorage.setItem('fomo-launch-result',JSON.stringify({userId:session.user.id,count:draftRef.current.length,pendingIds,boostIds:draftRef.current.filter(d=>d.mode==='boost').map(d=>d.listingId).filter(Boolean)}));}catch{}
  router.push('/profile/'+session.user.id);
 }
 async function reset(){
  if(busy)return;
  const db=getSupabase();setBusy(true);
  try{
   if(db&&session){const result=await db.auth.signOut({scope:'local'});if(result.error)throw result.error;}
   clearReferral();
   try{sessionStorage.removeItem('fomo-launch-result');}catch{}
   for(const d of draftRef.current)URL.revokeObjectURL(d.preview);
   if(avatarUrl.current)URL.revokeObjectURL(avatarUrl.current);
   avatarUrl.current='';queue.current=[];edits.current.clear();update(()=>[]);
   setSession(null);setStore({name:'',city:region?.city||'',phone:''});setAvatar(null);setAvatarPreview('');
   setConsent(false);setPromo(launchPromoDefault);setPromoApplied('');setMode('auction');setStep(1);setFailedPublish(false);
   cityEdited.current=false;
   setMessage(ar?'جاهز لتسجيل متجر جديد.':'Ready for the next store.');
  }catch{setMessage(ar?'تعذر إنهاء جلسة المتجر. أعد المحاولة.':'Could not end the store session. Please retry.');}
  finally{setBusy(false);}
 }
 const valid=drafts.length>=3&&drafts.every(d=>d.state!=='analyzing'&&(d.state==='published'||(d.title.trim().length>=2&&Number(d.price)>=1)));
 const count=drafts.filter(d=>d.state==='published').length;
 const steps=ar?['المتجر','الاتفاقية','المنتجات']:['Store','Agreement','Products'];
 return <main className="launchpad">
  <header className="launch-hero"><span className="launch-kicker"><Sparkles size={16}/>{ar?'انطلاقة فوموديل':'FomoDeal Launchpad'}</span>
   <h1>{ar?'افتح متجرك في دقيقة':'Launch your store in a minute'}</h1>
   <p>{ar?'جهّز المتجر، صوّر منتجاتك، وانشرها دفعة واحدة.':'Set up your store, capture products and publish them together.'}</p>
   <ShareButton path="/join" shareText={ar?'انضم كتاجر إلى فوموديل ⚡':'Join FomoDeal as a merchant ⚡'}/>
  </header>
  <ol className="launch-steps" aria-label={ar?'خطوات الانضمام':'Onboarding steps'}>{steps.map((s,i)=><li key={s} className={step===i+1?'current':step>i+1?'done':''} aria-current={step===i+1?'step':undefined}><span>{step>i+1?<Check size={15}/>:i+1}</span>{s}</li>)}</ol>
  {step===1&&<section className="launch-card">
   <h2><Store size={21}/>{ar?'بيانات المتجر':'Store details'}</h2>
   <button type="button" className="launch-logo" onClick={()=>logo.current?.click()}>
    {avatarPreview?<Image src={avatarPreview} alt="" width={62} height={62} unoptimized/>:<span><Camera size={25}/></span>}
    <span>{ar?'صوّر أو أضف شعار المتجر':'Capture or add store logo'}<small>{ar?'اختياري':'Optional'}</small></span>
   </button>
   <label>{ar?'اسم المتجر أو اسم العرض':'Store or display name'}<input className="field" maxLength={100} value={store.name} onChange={e=>setStore({...store,name:e.target.value})}/></label>
   <label>{ar?'المدينة':'City'}<input className="field" maxLength={80} value={store.city} onChange={e=>{cityEdited.current=true;setStore({...store,city:e.target.value});}}/></label>
   <label>{ar?'رقم الواتساب':'WhatsApp number'}<span className="launch-phone" dir="ltr">
    <select className="field" value={dial} aria-label={ar?'رمز الدولة':'Country code'} onChange={e=>{dialEdited.current=true;setDial(e.target.value);}}>
     <option value="+20">🇪🇬 +20</option><option value="+966">🇸🇦 +966</option><option value="+971">🇦🇪 +971</option>
    </select><input className="field" type="tel" inputMode="tel" autoComplete="tel-national" value={store.phone} onChange={e=>setStore({...store,phone:e.target.value})}/>
   </span></label>
   <label>{ar?'رمز الشريك (اختياري)':'Partner code (optional)'}<input className="field" dir="ltr" readOnly={lockedRef} maxLength={64} value={ref} onChange={e=>setRef(e.target.value.toLowerCase())}/></label>
   <button type="button" className="primary launch-main" onClick={nextStore}>{ar?'تابع للاتفاقية':'Continue to agreement'} <ChevronRight size={18}/></button>
  </section>}
  {step===2&&<section className="launch-card">
   <h2>{ar?'اتفاقية المتجر والدخول':'Agreement & sign-in'}</h2>
   <p className="muted">{ar?'راجع شروط نشر المنتجات، رسوم المنصة وسياسات الاسترداد قبل المتابعة.':'Review listing terms, platform fees and refund policies before continuing.'}</p>
   <label>{ar?'رمز العرض':'Promo code'}<input className="field" dir="ltr" maxLength={64} value={promo} onChange={e=>setPromo(e.target.value.toUpperCase())}/></label>
   <p className="muted">{ar?'يُطبق الرمز إذا كانت الحملة نشطة وممولة.':'The code applies when the campaign is active and funded.'}</p>
   <label className="launch-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>
    <span>{ar?'أوافق على اتفاقية التاجر والمنصة':'I accept the merchant and platform agreement'} · <Link href="/terms" target="_blank">{ar?'الشروط':'Terms'}</Link> · <Link href="/refund-policy" target="_blank">{ar?'الاسترداد':'Refunds'}</Link> · <Link href="/privacy" target="_blank">{ar?'الخصوصية':'Privacy'}</Link></span>
   </label>
   {!session&&<CompactSignIn consent={consent}/>}
   {sessionReady&&!getSupabase()&&<p role="status">{ar?'خدمة الدخول غير متاحة حالياً.':'Sign-in service is unavailable.'}</p>}
   {session&&<button type="button" className="primary launch-main" disabled={!consent||busy} onClick={()=>void setup()}>{busy?(ar?'جارٍ إعداد المتجر…':'Setting up…'):(ar?'ابدأ تصوير المنتجات':'Start capturing products')} <Camera size={18}/></button>}
   <button type="button" className="pill" disabled={busy} onClick={()=>setStep(1)}>{ar?'رجوع':'Back'}</button>
  </section>}
  {step===3&&<section className="launch-card launch-products">
   <h2><Camera size={21}/>{ar?'صوّر وانشر منتجاتك دفعة واحدة':'Capture and publish products in a batch'}</h2>
   <p className="muted">{ar?'أضف ٣ إلى ١٠ صور، وراجع التقديرات قبل النشر.':'Add 3–10 photos and review the estimates before publishing.'}</p>
   {promoApplied&&<p className="launch-note">{ar?'حُفظ رمز العرض للمتجر':'Promo code saved for this store'} · {promoApplied}</p>}
   <div className="launch-capture-actions">
    <button className="primary" type="button" disabled={drafts.length>=launchLimit||busy} onClick={()=>camera.current?.click()}><Camera size={19}/>{ar?'التقط صورة':'Take photo'}</button>
    <button className="secondary" type="button" disabled={drafts.length>=launchLimit||busy} onClick={()=>gallery.current?.click()}><Images size={19}/>{ar?'اختر صوراً':'Choose photos'}</button>
   </div>
   <div className="launch-mode" role="group" aria-label={ar?'طريقة النشر للجميع':'Publish mode for all'}>
    {(['fixed','auction','boost'] as const).map(m=><button key={m} type="button" aria-pressed={mode===m} onClick={()=>{setMode(m);update(items=>items.map(d=>d.state==='published'?d:{...d,mode:m}));}}>
     {m==='auction'?(ar?'سوق فوموديل · عمولة عند البيع':'FomoDeal Live · sale commission'):m==='boost'?(ar?'ترويج فوموديل · مدفوع':'FomoDeal Boost · paid promotion'):(ar?'Deal · سعر ثابت مجاني':'Deal · free fixed price')}</button>)}
   </div>
   <div className="launch-draft-grid">{drafts.map((d,i)=><article className="launch-draft" key={d.id}>
    <div className="launch-draft-top"><Image src={d.preview} alt={ar?'صورة المنتج':'Product photo'} width={100} height={100} unoptimized/>
     <div><strong>{ar?'منتج':'Product'} {i+1}</strong><small role="status">{d.state==='analyzing'?(ar?'جارٍ التقدير…':'Estimating…'):d.state==='published'?(ar?'تم النشر':'Published'):d.state==='error'?(ar?'راجع البيانات يدوياً':'Review details manually'):(ar?'جاهز للمراجعة':'Ready to review')}</small></div>
     {d.state!=='published'&&<button type="button" className="pill" disabled={busy} onClick={()=>remove(d.id)} aria-label={ar?'إزالة المنتج':'Remove product'}><Trash2 size={16}/></button>}
    </div>
    <label>{ar?'اسم المنتج':'Product name'}<input className="field" value={d.title} disabled={d.state==='published'} onChange={e=>edit(d.id,'title',e.target.value)}/></label>
    <label>{ar?'السعر (EGP)':'Price (EGP)'}<input className="field" type="number" min="1" value={d.price} disabled={d.state==='published'} onChange={e=>edit(d.id,'price',e.target.value)}/></label>
    <details open={d.state==='error'||!d.price?true:undefined}><summary>{ar?'تفاصيل المنتج':'Product details'}</summary>
     <label>{ar?'الفئة':'Category'}<select className="field" value={d.category} disabled={d.state==='published'} onChange={e=>edit(d.id,'category',e.target.value)}>
      {marketCategories.map(c=><option key={c} value={c}>{categoryNames[c][locale]}</option>)}</select></label>
     <label>{ar?'الحالة':'Condition'}<select className="field" value={d.condition} disabled={d.state==='published'} onChange={e=>edit(d.id,'condition',e.target.value)}>
      {launchConditions.map(c=><option key={c} value={c}>{conditionLabels[c][locale]}</option>)}</select></label>
     <label>{ar?'الوصف':'Description'}<textarea className="field" value={d.notes} disabled={d.state==='published'} onChange={e=>edit(d.id,'notes',e.target.value)}/></label>
     <label>{ar?'طريقة النشر':'Listing type'}<select className="field" value={d.mode} disabled={d.state==='published'} onChange={e=>edit(d.id,'mode',e.target.value)}>
      <option value="fixed">Deal</option><option value="auction">FomoDeal Live</option><option value="boost">FomoDeal Boost</option></select></label>
    </details>
   </article>)}</div>
   <button type="button" className="primary launch-main" disabled={!valid||busy||count===drafts.length} onClick={()=>void publish()}>
    <Upload size={18}/>{busy?(ar?'جارٍ النشر…':'Publishing…'):failedPublish?(ar?'أعد محاولة النشر':'Retry publishing'):(ar?'انشر الكل وابدأ البيع الآن ⚡':'Publish All & Go Live ⚡')}
   </button>
   {count>0&&<p className="muted">{count}/{drafts.length} {ar?'منشور':'published'}</p>}
   <button type="button" className="pill" disabled={busy||count>0} onClick={()=>setStep(2)}>{ar?'رجوع':'Back'}</button>
  </section>}
  <input ref={logo} className="launch-hidden" type="file" accept="image/*" onChange={e=>{void selectLogo(e.target.files?.[0]);e.target.value='';}}/>
  <input ref={camera} className="launch-hidden" type="file" accept="image/*" capture="environment" onChange={e=>{addFiles(e.target.files);e.target.value='';}}/>
  <input ref={gallery} className="launch-hidden" type="file" accept="image/*" multiple onChange={e=>{addFiles(e.target.files);e.target.value='';}}/>
  {message&&<p className="launch-message" role="status">{message}</p>}
  {kiosk&&<button type="button" className="launch-reset" disabled={busy} onClick={()=>void reset()}><RotateCcw size={15}/>{ar?'تسجيل محل جديد (إعادة ضبط الآيباد)':'New store (reset iPad)'}</button>}
 </main>;
}
