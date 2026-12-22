'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { PhoneAuth } from './phone-auth';
import { EmailAuth } from './email-auth';
import { PasskeyAction } from './passkey-action';
import { SocialSignIn } from './social-sign-in';
import { marketCategories, categoryNames, type MarketCategory } from '@/lib/market-categories';
import { Camera, ImagePlus, Sparkles, Video, X } from 'lucide-react';
import { LegalConsent } from './legal-consent';
import { imageTypes, maxImageBytes, type Appraisal } from '@/lib/appraisal';
type SelectedPhoto={file:File;preview:string};
export function AccountForm({mode}:{mode:'admin'|'sell'}){
 const locale=useLocale(),ar=locale==='ar';
 const [ready,setReady]=useState(false),[title,setTitle]=useState(''),[price,setPrice]=useState('');
 const [city,setCity]=useState(''),[image,setImage]=useState(''),[photos,setPhotos]=useState<SelectedPhoto[]>([]);
 const photoPreviewUrls=useRef(new Set<string>()),appraisalController=useRef<AbortController|null>(null);
 const [video,setVideo]=useState<File|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [category,setCategory]=useState<MarketCategory>('electronics'),[quantity,setQuantity]=useState('1'),[specs,setSpecs]=useState('');
 const [appraisalNote,setAppraisalNote]=useState('');
 const [locationStatus,setLocationStatus]=useState<'idle'|'detecting'|'detected'|'manual'>('idle');
 const [consent,setConsent]=useState(false);
 const [showPublishAuth,setShowPublishAuth]=useState(false);
 const publishAuth=useRef<HTMLElement|null>(null);
 useEffect(()=>()=>{appraisalController.current?.abort();for(const url of photoPreviewUrls.current)URL.revokeObjectURL(url);},[]);
 useEffect(()=>{
  if(mode!=='sell')return;
  const timer=window.setTimeout(()=>{
   try{
    const draft=JSON.parse(sessionStorage.getItem('fomodeal-sell-draft')||'null');
    if(!draft||typeof draft.title!=='string'||!Number.isFinite(draft.price)||draft.price<1)return;
    setTitle(draft.title.slice(0,80));setPrice(String(draft.price));
    if(typeof draft.specs==='string')setSpecs(draft.specs.slice(0,300));
    if(marketCategories.includes(draft.category))setCategory(draft.category as MarketCategory);
    if(draft.source==='gemini'&&[5,15,30].includes(draft.durationMinutes)&&['A+','A','B','unknown'].includes(draft.grade)){
     setAppraisalNote(ar?'التقييم الظاهري المقترح: '+draft.grade+' · مدة مقترحة: '+draft.durationMinutes+' دقيقة. راجع البيانات قبل النشر.':
      'Suggested visible grade: '+draft.grade+' · Suggested duration: '+draft.durationMinutes+' min. Review before publishing.');
    }
    setMessage(draft.source==='demo'?(ar?'السعر مرجع توضيحي محلي. عدّله قبل الإرسال.':'Price is an illustrative local reference. Edit it before submitting.'):
     (ar?'تم ملء مسودة الإعلان. راجعها قبل الإرسال.':'Listing draft filled. Review before submitting.'));
    sessionStorage.removeItem('fomodeal-sell-draft');
   }catch{}
  },0);
  return ()=>clearTimeout(timer);
 },[mode,ar]);
 useEffect(()=>{
  if(mode!=='sell')return;
  let active=true;
  const applyLocation=(location:{label?:string;city?:string;country?:string}|null)=>{
   const label=location?.label?.trim()||[location?.city,location?.country].filter(Boolean).join(', ');
   if(!active||!label)return false;
   setCity(current=>current.trim()?current:label);
   setLocationStatus('detected');
   return true;
  };
  async function detect(){
   setLocationStatus('detecting');
   try{
    const response=await fetch('/api/location',{cache:'no-store'});
    const data=await response.json() as {location?:{label?:string;city?:string;country?:string}|null};
    if(response.ok&&applyLocation(data.location||null))return;
   }catch{}
   if(!navigator.geolocation){if(active)setLocationStatus('manual');return;}
   navigator.geolocation.getCurrentPosition(position=>{
    const params=new URLSearchParams({lat:String(position.coords.latitude),lon:String(position.coords.longitude)});
    void fetch('/api/location?'+params.toString(),{cache:'no-store'}).then(async response=>{
     const data=await response.json() as {location?:{label?:string;city?:string;country?:string}|null};
     if(!response.ok||!applyLocation(data.location||null))if(active)setLocationStatus('manual');
    }).catch(()=>{if(active)setLocationStatus('manual');});
   },()=>{if(active)setLocationStatus('manual');},{enableHighAccuracy:false,maximumAge:900000,timeout:7000});
  }
  void detect();
  return ()=>{active=false;};
 },[mode]);
 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  void db.auth.getSession().then(({data})=>setReady(!!data.session));
  const {data:{subscription}}=db.auth.onAuthStateChange((_e,s)=>setReady(!!s));
  return ()=>subscription.unsubscribe();
 },[]);
 useEffect(()=>{
  if(showPublishAuth)publishAuth.current?.scrollIntoView({behavior:'smooth',block:'start'});
 },[showPublishAuth]);
 function addPhotos(files:FileList|null):File|null{
  if(!files?.length)return null;
  const selected=Array.from(files);
  const invalid=selected.find(file=>!imageTypes.includes(file.type)||file.size<1||file.size>maxImageBytes);
  if(invalid){setMessage(ar?'اختر صور JPEG أو PNG أو WebP، بحجم أقصى ٤ ميغابايت للصورة.':'Use JPEG, PNG or WebP photos up to 4 MB each.');return null;}
  const available=Math.max(0,3-photos.length),added=selected.slice(0,available).map(file=>{
   const preview=URL.createObjectURL(file);photoPreviewUrls.current.add(preview);return {file,preview};
  });
  setPhotos([...photos,...added]);
  setMessage(photos.length+selected.length>3?(ar?'يمكن إضافة ٣ صور كحد أقصى.':'You can add up to 3 photos.'):'');
  return added[0]?.file||null;
 }
 async function valuePhoto(photo:File){
  appraisalController.current?.abort();
  const controller=new AbortController();appraisalController.current=controller;
  setBusy(true);setAppraisalNote('');setMessage(ar?'جارٍ تحليل الصورة وملء المسودة…':'Analyzing photo and filling the draft…');
  try{
   const body=new FormData();body.set('image',photo);body.set('hint',title.trim());body.set('locale',locale);
   const response=await fetch('/api/agent/valuate',{method:'POST',body,signal:controller.signal});
   const result=await response.json() as {appraisal?:Appraisal};
   if(!response.ok||!result.appraisal){setMessage(ar?'تعذر تقييم الصورة الآن. أضف اسم الموديل والسعر يدويًا.':'Photo pricing is unavailable. Enter the model and price manually.');return;}
   const appraisal=result.appraisal;
   if(appraisal.title)setTitle(appraisal.title);
   if(appraisal.specs)setSpecs(appraisal.specs);
   if(appraisal.priceEgp)setPrice(String(appraisal.priceEgp));
   if(marketCategories.some(value=>value===appraisal.category))setCategory(appraisal.category as MarketCategory);
   if(appraisal.source==='illustrative'){
    setAppraisalNote(ar?'السعر مرجع توضيحي محلي؛ لم تُحلّل الصورة. راجع السعر قبل النشر.':'Illustrative local price only; the image was not analyzed. Review it before publishing.');
   }else{
    setAppraisalNote(ar?`تقدير آلي مبدئي · حالة ظاهرة: ${appraisal.grade}. تحقّق من المواصفات والسعر.`:`Initial AI estimate · visible condition: ${appraisal.grade}. Verify the specs and price.`);
   }
   setMessage(ar?'تم تحديث المسودة. راجع كل البيانات قبل النشر.':'Draft updated. Review all details before publishing.');
  }catch(error){if(!(error instanceof DOMException&&error.name==='AbortError'))setMessage(ar?'تعذر الاتصال بخدمة التقييم.':'Could not reach the appraisal service.');}
  finally{if(appraisalController.current===controller){appraisalController.current=null;setBusy(false);}}
 }
 async function submit(){
  if(mode==='sell'){
   const amount=Number(price),qty=Number(quantity),imageUrls=image.split(/[\n,]+/).map(x=>x.trim()).filter(Boolean);
   if(!title.trim()||!city.trim()||imageUrls.length+photos.length<1||imageUrls.length+photos.length>3||imageUrls.some(x=>!/^https:\/\//i.test(x))||!Number.isFinite(amount)||amount<1||amount>10000000||!Number.isInteger(qty)||qty<1||qty>100000){
    setMessage(ar?'تحقق من البيانات، وأضف من صورة إلى ٣ صور إجمالًا.':'Check the details and add 1–3 photos in total.');return;
   }
   if(video&&(!['video/mp4','video/quicktime','video/webm'].includes(video.type)||video.size<1||video.size>50*1024*1024)){
    setMessage(ar?'اختر فيديو MP4 أو MOV أو WebM بحجم لا يتجاوز ٥٠ ميغابايت.':'Choose an MP4, MOV, or WebM video up to 50 MB.');return;
   }
   if(!consent){setMessage(ar?'وافق على الشروط لإرسال الإعلان.':'Accept the terms to publish this listing.');return;}
  }
  const db=getSupabase();if(!db)return;
  const {data:{session}}=await db.auth.getSession();
  if(!session){setReady(false);if(mode==='sell')setShowPublishAuth(true);return;}
  setBusy(true);
  let uploadedVideoPath:string|null=null;
  const uploadedImagePaths:string[]=[];
  try{
   if(mode==='admin'){
    const r=await fetch('/api/admin',{headers:{Authorization:'Bearer '+session.access_token}});
    setMessage(r.ok?(ar?'تم التحقق من صلاحية الإدارة.':'Administrator verified.'):(ar?'غير مصرح.':'Forbidden.'));return;
   }
   const amount=Number(price),qty=Number(quantity);
   const imageUrls=image.split(/[\n,]+/).map(x=>x.trim()).filter(Boolean);
   if(!title.trim()||!city.trim()||imageUrls.length+photos.length<1||imageUrls.length+photos.length>3||imageUrls.some(x=>!/^https:\/\//i.test(x))||!Number.isFinite(amount)||amount<1||amount>10000000||!Number.isInteger(qty)||qty<1||qty>100000){
    setMessage(ar?'تحقق من البيانات، وأضف من صورة إلى ٣ صور إجمالًا.':'Check the details and add 1–3 photos in total.');return;
   }
   if(video&&(!['video/mp4','video/quicktime','video/webm'].includes(video.type)||video.size<1||video.size>50*1024*1024)){
    setMessage(ar?'اختر فيديو MP4 أو MOV أو WebM بحجم لا يتجاوز ٥٠ ميغابايت.':'Choose an MP4, MOV, or WebM video up to 50 MB.');return;
   }
   let videoUrl:string|null=null;
   const uploadedImageUrls:string[]=[];
   for(const selectedPhoto of photos){
    const photo=selectedPhoto.file;
    const ext=photo.type==='image/png'?'png':photo.type==='image/webp'?'webp':'jpg';
    const path=session.user.id+'/'+crypto.randomUUID()+'/'+crypto.randomUUID()+'.'+ext;
    const uploaded=await db.storage.from('review-media').upload(path,photo,{upsert:false,contentType:photo.type,cacheControl:'3600'});
    if(uploaded.error){
     if(uploadedImagePaths.length)await db.storage.from('review-media').remove(uploadedImagePaths);
     setMessage(ar?'تعذر رفع الصور. تحقّق من اتصال التخزين ثم حاول مجددًا.':'Photo upload failed. Check storage connectivity and try again.');return;
    }
    uploadedImagePaths.push(path);
    uploadedImageUrls.push(db.storage.from('review-media').getPublicUrl(path).data.publicUrl);
   }
   const allImageUrls=[...uploadedImageUrls,...imageUrls];
   if(video){
    const ext=video.type==='video/quicktime'?'mov':video.type==='video/webm'?'webm':'mp4';
    uploadedVideoPath=session.user.id+'/'+crypto.randomUUID()+'.'+ext;
    const uploaded=await db.storage.from('listing-videos').upload(uploadedVideoPath,video,{upsert:false,contentType:video.type,cacheControl:'3600'});
    if(uploaded.error){
     if(uploadedImagePaths.length)await db.storage.from('review-media').remove(uploadedImagePaths);
     uploadedVideoPath=null;
     setMessage(ar?'تعذر رفع الفيديو. قد يحتاج تخزين الفيديو إلى تفعيل من إعدادات قاعدة البيانات.':'Video upload failed. Product video storage may need its database migration.');return;
    }
    videoUrl=db.storage.from('listing-videos').getPublicUrl(uploadedVideoPath).data.publicUrl;
   }
   const r=await db.from('listings').insert({owner_id:session.user.id,title,brand:'',market_category:category,quantity:qty,model:title,condition:'good',price_piasters:Math.round(amount*100),city,description:specs.trim(),image_url:allImageUrls[0],image_urls:allImageUrls,video_url:videoUrl,is_sample:false,seller_type:'c2c',status:'active'}).select('id').single();
   if(r.error&&uploadedVideoPath)await db.storage.from('listing-videos').remove([uploadedVideoPath]);
   if(r.error&&uploadedImagePaths.length)await db.storage.from('review-media').remove(uploadedImagePaths);
   if(r.error||!r.data){setMessage(ar?'تعذر إرسال الإعلان.':'Unable to submit listing.');return;}
   for(const selectedPhoto of photos){URL.revokeObjectURL(selectedPhoto.preview);photoPreviewUrls.current.delete(selectedPhoto.preview);}
   setPhotos([]);setImage('');
   setMessage(ar?'أُرسل الإعلان للمراجعة والاعتماد.':'Listing submitted for review.');
   if(!videoUrl){
    try{
     const generated=await fetch('/api/ai/reel',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({listingId:r.data.id,imageUrls:allImageUrls,locale})});
     const result=await generated.json() as {videoUrl?:string;error?:string};
     if(generated.ok&&result.videoUrl)setMessage(ar?'تم نشر الإعلان وتجهيز فيديو المنتج.':'Listing published and product reel generated.');
     else if(generated.status===503)setMessage(ar?'نُشر الإعلان؛ توليد الفيديو يحتاج إعداد مزوّد الفيديو في الخادم.':'Listing published. AI reel generation needs a configured video provider.');
     else setMessage(ar?'نُشر الإعلان؛ تعذر توليد الفيديو حالياً.':'Listing published. Reel generation is temporarily unavailable.');
    }catch{setMessage(ar?'نُشر الإعلان؛ تعذر الاتصال بمولّد الفيديو.':'Listing published. Could not reach the video generator.');}
   }
  }catch{
   if(uploadedVideoPath)try{await db.storage.from('listing-videos').remove([uploadedVideoPath]);}catch{}
   if(uploadedImagePaths.length)try{await db.storage.from('review-media').remove(uploadedImagePaths);}catch{}
   setMessage(ar?'حدث خطأ أثناء تجهيز الإعلان. حاول مجددًا.':'Something went wrong while preparing the listing. Try again.');
  }
  finally{setBusy(false);}
 }
 return <main className="form-page"><h1>{mode==='sell'?(ar?'اعرض للبيع':'Sell an item'):(ar?'الإدارة':'Administration')}</h1>
  {mode==='sell'&&<p className="sell-intro muted">{ar?'صوّر منتجك وقدّر سعره قبل تسجيل الدخول. سنطلب الدخول عند نشر الإعلان فقط.':'Take a product photo and estimate its price before signing in. Sign-in is needed only to publish.'}</p>}
  <section className="account-section sell-editor">{mode==='sell'||ready?<>
   {mode==='sell'&&<>
    {appraisalNote&&<p className="muted">{appraisalNote}</p>}
    <label>{ar?'الفئة':'Category'}<select className="field" value={category} onChange={e=>setCategory(e.target.value as MarketCategory)}>{marketCategories.map(c=><option key={c} value={c}>{categoryNames[c][locale]}</option>)}</select></label>
    <label>{ar?'اسم المنتج':'Product name'}<input className="field" value={title} onChange={e=>setTitle(e.target.value)}/></label>
    <label>{ar?'المواصفات':'Specs'}<input className="field" value={specs} maxLength={300} onChange={e=>setSpecs(e.target.value)}/></label>
    <label>{ar?'عدد القطع':'Quantity'}<input className="field" type="number" min="1" max="100000" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>
    <label>{ar?'السعر بالجنيه':'Price in EGP'}<input className="field" type="number" min="1" value={price} onChange={e=>setPrice(e.target.value)}/></label>
    <label>{ar?'المدينة والدولة':'City and country'}<input className="field" value={city} onChange={e=>{setCity(e.target.value);setLocationStatus('manual');}} placeholder={ar?'مثال: القاهرة، مصر':'e.g. Cairo, Egypt'}/>
     <small role="status" aria-live="polite" className={'muted location-hint'+(locationStatus==='detecting'?' location-detecting':'')}>{locationStatus==='detecting'?(ar?'جارٍ اكتشاف موقعك التقريبي…':'Detecting your approximate location…'):locationStatus==='detected'?(ar?'تم ملء الموقع تلقائياً؛ يمكنك تعديله.':'Location filled automatically; you can edit it.'):(ar?'نستخدم موقع الشبكة التقريبي، وقد يطلب المتصفح إذناً لاستخدام GPS.':'We use approximate network location first; your browser may ask permission for GPS.')}</small>
    </label>
    <div className="listing-photo-upload"><span className="listing-photo-label">{ar?'صور المنتج (حتى ٣)':'Product photos (up to 3)'}</span>
     <div className="actions">
      <label className="secondary listing-photo-picker"><Camera size={17}/>{ar?'التقط صورة':'Take a photo'}
       <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={busy||photos.length>=3} onChange={e=>{const photo=addPhotos(e.target.files);if(photo)void valuePhoto(photo);e.currentTarget.value='';}}/>
      </label>
      <label className="secondary listing-photo-picker"><ImagePlus size={17}/>{ar?'اختر من الصور':'Choose photos'}
       <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy||photos.length>=3} onChange={e=>{const photo=addPhotos(e.target.files);if(photo)void valuePhoto(photo);e.currentTarget.value='';}}/>
      </label>
     </div>
     {photos.length>0&&<div className="listing-photo-grid">{photos.map((photo,index)=><div className="listing-photo-thumb" key={`${photo.file.name}-${photo.file.lastModified}-${index}`}>
      <Image src={photo.preview} width={360} height={360} unoptimized alt={ar?`معاينة الصورة ${index+1}`:`Product photo ${index+1} preview`}/>
      <button type="button" className="pill" aria-label={ar?'إزالة الصورة':'Remove photo'} onClick={()=>{URL.revokeObjectURL(photo.preview);photoPreviewUrls.current.delete(photo.preview);setPhotos(photos.filter((_,i)=>i!==index));}}><X size={15}/></button>
     </div>)}</div>}
     <p className="muted">{ar?'صور JPEG أو PNG أو WebP، حتى ٤ ميغابايت للصورة.':'JPEG, PNG or WebP, up to 4 MB per photo.'}</p>
     {photos.length>0&&<button type="button" className="secondary" disabled={busy} onClick={()=>void valuePhoto(photos[0].file)}><Sparkles size={16}/>{busy?(ar?'جارٍ ملء المسودة…':'Filling the draft…'):(ar?'أعد تحليل الصورة':'Run photo autofill again')}</button>}
    </div>
    <label>{ar?'روابط صور إضافية':'Additional image URLs'}<input className="field" type="text" placeholder="https://cdn.example.com/product.jpg" value={image} onChange={e=>setImage(e.target.value)}/></label>
    <div className="listing-photo-upload"><span className="listing-photo-label"><Video size={17}/>{ar?'فيديو المنتج · اختياري':'Product video · optional'}</span>
     <label className="secondary listing-photo-picker"><Video size={17}/>{video?(ar?'تغيير الفيديو':'Change video'):(ar?'اختر فيديو المنتج':'Choose product video')}
      <input type="file" accept="video/mp4,video/quicktime,video/webm" disabled={busy} onChange={e=>setVideo(e.target.files?.[0]||null)}/>
     </label>
    </div>
    <p className="muted">{video?video.name:(ar?'فيديو قصير من البائع، MP4/MOV/WebM حتى ٥٠ ميغابايت.':'Seller-recorded MP4/MOV/WebM, up to 50 MB.')}</p>
   </>}
   {mode==='sell'&&<LegalConsent checked={consent} onChange={setConsent}/>}
   <button className="primary sell-publish" disabled={busy} onClick={()=>void submit()}>{mode==='sell'?(ar?'انشر إعلانك':'Publish listing'):(ar?'إرسال':'Submit')}</button>
   {mode==='sell'&&!ready&&showPublishAuth&&<section ref={publishAuth} className="publish-auth-panel" aria-labelledby="publish-auth-title">
    <div><p className="eyebrow">{ar?'الخطوة الأخيرة':'FINAL STEP'}</p><h2 id="publish-auth-title">{ar?'سجّل الدخول لمتابعة النشر':'Sign in to publish'}</h2><p className="muted">{ar?'لا يوجد عربون مسبق. أكمل تسجيل الدخول لنشر الإعلان.':'No upfront deposit. Complete sign-in to publish the listing.'}</p></div>
    <PhoneAuth allowSignup={consent}/><EmailAuth canContinue={consent}/><PasskeyAction canContinue={consent}/><SocialSignIn canContinue={consent}/>
   </section>}
  </>:<><LegalConsent checked={consent} onChange={setConsent}/><PhoneAuth allowSignup={consent}/><EmailAuth canContinue={consent}/><PasskeyAction canContinue={consent}/><SocialSignIn canContinue={consent}/></>}{message&&<p role="status">{message}</p>}</section></main>;
}
