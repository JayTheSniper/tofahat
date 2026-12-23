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
import { Camera, Mic, X } from 'lucide-react';
import { LegalConsent } from './legal-consent';
import { imageTypes, maxImageBytes, type Appraisal } from '@/lib/appraisal';
import { useRegion } from './regional-settings';
type SelectedPhoto={file:File;preview:string};
type ListingCondition='like_new'|'good'|'fair'|'unknown';
function conditionForGrade(grade:Appraisal['grade']):ListingCondition{
 return grade==='A+'?'like_new':grade==='A'?'good':grade==='B'?'fair':'unknown';
}
type SpeechResult={isFinal:boolean;0:{transcript:string}};
type SpeechRecognitionLike={lang:string;continuous:boolean;interimResults:boolean;maxAlternatives:number;
 onresult:((event:{resultIndex:number;results:ArrayLike<SpeechResult>})=>void)|null;
 onerror:(()=>void)|null;onend:(()=>void)|null;start:()=>void;stop:()=>void};
type SpeechRecognitionConstructor=new()=>SpeechRecognitionLike;
async function videoFrame(file:File):Promise<File>{
 const url=URL.createObjectURL(file),video=document.createElement('video');
 try{
  video.preload='metadata';video.muted=true;video.playsInline=true;video.src=url;
  await new Promise<void>((resolve,reject)=>{video.onloadedmetadata=()=>resolve();video.onerror=()=>reject(new Error('Video unavailable'));});
  if(!Number.isFinite(video.duration)||video.duration<=0)throw new Error('Video duration unavailable');
  video.currentTime=Math.min(.8,video.duration/3);
  await new Promise<void>((resolve,reject)=>{video.onseeked=()=>resolve();video.onerror=()=>reject(new Error('Video frame unavailable'));});
  const scale=Math.min(1,1024/Math.max(video.videoWidth,video.videoHeight));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
  const context=canvas.getContext('2d');if(!context)throw new Error('Canvas unavailable');context.drawImage(video,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('Frame unavailable')),'image/jpeg',.82));
  return new File([blob],'listing-frame.jpg',{type:'image/jpeg'});
 }finally{URL.revokeObjectURL(url);video.removeAttribute('src');video.load();}
}
export function AccountForm({mode}:{mode:'admin'|'sell'}){
 const locale=useLocale(),ar=locale==='ar';
 // Listing prices in the current marketplace ledger are denominated in EGP.
 const region=useRegion(),currency='EGP';
 const listingCity=region?.city||'';
 const [ready,setReady]=useState(false),[title,setTitle]=useState(''),[price,setPrice]=useState('');
 const [city,setCity]=useState(''),[description,setDescription]=useState(''),[photos,setPhotos]=useState<SelectedPhoto[]>([]);
 const photoPreviewUrls=useRef(new Set<string>());
 const [video,setVideo]=useState<File|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [category,setCategory]=useState<MarketCategory>('electronics'),[condition,setCondition]=useState<ListingCondition>('good'),[quantity,setQuantity]=useState('1');
 const [appraisalNote,setAppraisalNote]=useState('');
 const appraisalSequence=useRef(0),manualFields=useRef(new Set<string>());
 const speechRecognition=useRef<SpeechRecognitionLike|null>(null),speechTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const audioRecorder=useRef<MediaRecorder|null>(null),audioStream=useRef<MediaStream|null>(null),audioChunks=useRef<Blob[]>([]),voicePressed=useRef(false);
 const [listening,setListening]=useState(false);
 const [consent,setConsent]=useState(false);
 const [showPublishAuth,setShowPublishAuth]=useState(false);
 const publishAuth=useRef<HTMLElement|null>(null);
 useEffect(()=>()=>{for(const url of photoPreviewUrls.current)URL.revokeObjectURL(url);},[]);
 useEffect(()=>()=>{if(speechTimer.current)clearTimeout(speechTimer.current);speechRecognition.current?.stop();audioRecorder.current?.stop();audioStream.current?.getTracks().forEach(track=>track.stop());},[]);
 useEffect(()=>{
  if(mode!=='sell')return;
  const timer=window.setTimeout(()=>{
   try{
    const draft=JSON.parse(sessionStorage.getItem('fomodeal-sell-draft')||'null');
    if(!draft||typeof draft.title!=='string'||!Number.isFinite(draft.price)||draft.price<1)return;
    setTitle(draft.title.slice(0,80));setPrice(String(draft.price));
    if(marketCategories.some(value=>value===draft.category))setCategory(draft.category as MarketCategory);
    if(draft.source==='gemini'&&[5,15,30].includes(draft.durationMinutes)&&['A+','A','B','unknown'].includes(draft.grade)){
     setCondition(conditionForGrade(draft.grade));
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
  const db=getSupabase();if(!db)return;
  void db.auth.getSession().then(({data})=>setReady(!!data.session));
  const {data:{subscription}}=db.auth.onAuthStateChange((_e,s)=>setReady(!!s));
  return ()=>subscription.unsubscribe();
 },[]);
 useEffect(()=>{
  if(showPublishAuth)publishAuth.current?.scrollIntoView({behavior:'smooth',block:'start'});
 },[showPublishAuth]);
 function applyAppraisal(appraisal:Appraisal,request:number){
  if(request!==appraisalSequence.current)return;
  if(appraisal.title&&!manualFields.current.has('title'))setTitle(appraisal.title);
  if(!manualFields.current.has('price')){
   const estimate=appraisal.priceEgp;
   if(estimate)setPrice(String(estimate));
  }
  if(!manualFields.current.has('category')&&marketCategories.some(value=>value===appraisal.category))setCategory(appraisal.category as MarketCategory);
  if(!manualFields.current.has('condition'))setCondition(conditionForGrade(appraisal.grade));
  if(!manualFields.current.has('description'))setDescription(appraisal.notes);
  setAppraisalNote(appraisal.source==='illustrative'?
   (ar?'مرجع سعري توضيحي فقط؛ لم تُحلل الصورة. راجع البيانات.':'Illustrative price reference only; the image was not analyzed. Review the details.'):
   (ar?`تقدير أولي · حالة ظاهرة: ${appraisal.grade}. راجع المواصفات والسعر قبل النشر.`:`Initial estimate · visible condition: ${appraisal.grade}. Review specs and price before publishing.`));
 }
 async function valuePhoto(photo:File,hint=''){
  const request=++appraisalSequence.current;manualFields.current.clear();
  try{
   const body=new FormData();body.set('image',photo);body.set('hint',hint);body.set('locale',locale);
   const response=await fetch('/api/agent/valuate',{method:'POST',body,signal:AbortSignal.timeout(9000)});
   const result=await response.json() as {appraisal?:Appraisal};
   if(response.ok&&result.appraisal)applyAppraisal(result.appraisal,request);
   else if(request===appraisalSequence.current)setAppraisalNote(ar?'تعذر التقدير التلقائي؛ يمكنك مراجعة التفاصيل يدويًا.':'Automatic estimate unavailable; you can review the details manually.');
  }catch{if(request===appraisalSequence.current)setAppraisalNote(ar?'تعذر التقدير التلقائي؛ بقيت الصورة محفوظة في المسودة.':'Automatic estimate unavailable; your photo remains in the draft.');}
 }
 async function parseVoice(transcript:string){
  const request=++appraisalSequence.current;manualFields.current.clear();
  try{
   const response=await fetch('/api/agent/parse-listing',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({transcript,locale}),signal:AbortSignal.timeout(9000)});
   const result=await response.json() as {appraisal?:Appraisal};
   if(response.ok&&result.appraisal)applyAppraisal(result.appraisal,request);
   else if(request===appraisalSequence.current)setAppraisalNote(ar?'تعذر تحويل الصوت إلى مسودة. أعد المحاولة أو عدّل الحقول.':'Could not turn speech into a draft. Try again or edit the fields.');
  }catch{if(request===appraisalSequence.current)setAppraisalNote(ar?'تعذر الاتصال بمحلل الصوت.':'Could not reach the voice parser.');}
 }
 async function parseVoiceAudio(blob:Blob){
  const request=++appraisalSequence.current;manualFields.current.clear();
  try{
   const body=new FormData();body.set('audio',blob,'voice-listing.'+(blob.type.includes('mp4')?'m4a':blob.type.includes('ogg')?'ogg':'webm'));body.set('locale',locale);
   const response=await fetch('/api/agent/parse-listing',{method:'POST',body,signal:AbortSignal.timeout(12000)});
   const result=await response.json() as {appraisal?:Appraisal};
   if(response.ok&&result.appraisal)applyAppraisal(result.appraisal,request);
   else if(request===appraisalSequence.current)setAppraisalNote(ar?'تعذر تحليل التسجيل؛ راجع الحقول أو جرّب الإملاء الصوتي.':'Audio could not be parsed. Review the fields or try speech dictation.');
  }catch{if(request===appraisalSequence.current)setAppraisalNote(ar?'تعذر تحليل التسجيل الصوتي.':'Could not process the audio recording.');}
 }
 function startSpeechRecognition(){
  if(speechRecognition.current)return;
  const browser=window as typeof window&{SpeechRecognition?:SpeechRecognitionConstructor;webkitSpeechRecognition?:SpeechRecognitionConstructor};
  const Recognition=browser.SpeechRecognition||browser.webkitSpeechRecognition;
  if(!Recognition){setAppraisalNote(ar?'الإملاء الصوتي غير متاح في هذا المتصفح.':'Voice listing is unavailable in this browser.');return;}
  let transcript='';const recognition=new Recognition();recognition.lang=ar?'ar-EG':'en-US';recognition.continuous=false;recognition.interimResults=true;recognition.maxAlternatives=1;
  recognition.onresult=event=>{for(let i=event.resultIndex;i<event.results.length;i++)transcript+=event.results[i][0].transcript;};
  recognition.onerror=()=>{speechRecognition.current=null;setListening(false);setAppraisalNote(ar?'تعذر تسجيل الصوت.':'Voice capture failed.');};
  recognition.onend=()=>{speechRecognition.current=null;setListening(false);if(transcript.trim())void parseVoice(transcript.trim().slice(0,600));};
  speechRecognition.current=recognition;setListening(true);navigator.vibrate?.(10);
  try{recognition.start();speechTimer.current=setTimeout(()=>recognition.stop(),3000);}catch{speechRecognition.current=null;setListening(false);}
 }
 async function startVoice(){
  if(audioRecorder.current||speechRecognition.current)return;
  voicePressed.current=true;setListening(true);navigator.vibrate?.(10);
  if(typeof MediaRecorder==='undefined'||!navigator.mediaDevices?.getUserMedia){startSpeechRecognition();return;}
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:true});
   if(!voicePressed.current){stream.getTracks().forEach(track=>track.stop());setListening(false);return;}
   audioStream.current=stream;
   const mimeType=['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(type=>MediaRecorder.isTypeSupported(type));
   const recorder=new MediaRecorder(stream,mimeType?{mimeType}:undefined);audioRecorder.current=recorder;audioChunks.current=[];
   recorder.ondataavailable=event=>{if(event.data.size)audioChunks.current.push(event.data);};
   recorder.onstop=()=>{
    const blob=new Blob(audioChunks.current,{type:recorder.mimeType||'audio/webm'});
    audioChunks.current=[];stream.getTracks().forEach(track=>track.stop());audioStream.current=null;audioRecorder.current=null;setListening(false);
    if(blob.size>0)void parseVoiceAudio(blob);
   };
   recorder.start();speechTimer.current=setTimeout(()=>stopVoice(),3000);
  }catch{voicePressed.current=false;setListening(false);startSpeechRecognition();}
 }
 function stopVoice(){
  voicePressed.current=false;
  if(speechTimer.current){clearTimeout(speechTimer.current);speechTimer.current=null;}
  if(audioRecorder.current?.state==='recording'){audioRecorder.current.stop();return;}
  speechRecognition.current?.stop();
 }
 function addPhotos(files:FileList|null){
  if(!files?.length)return;
  const selected=Array.from(files);
  const invalid=selected.find(file=>!imageTypes.includes(file.type)||file.size<1||file.size>maxImageBytes);
  if(invalid){setMessage(ar?'اختر صور JPEG أو PNG أو WebP، بحجم أقصى ٤ ميغابايت للصورة.':'Use JPEG, PNG or WebP photos up to 4 MB each.');return;}
  const available=Math.max(0,3-photos.length),added=selected.slice(0,available).map(file=>{
   const preview=URL.createObjectURL(file);photoPreviewUrls.current.add(preview);return {file,preview};
  });
  setPhotos([...photos,...added]);
  setMessage(photos.length+selected.length>3?(ar?'يمكن إضافة ٣ صور كحد أقصى.':'You can add up to 3 photos.'):'');
  if(added[0])void valuePhoto(added[0].file,title.trim());
 }
 async function addMedia(files:FileList|null){
  const file=files?.[0];if(!file)return;
  if(imageTypes.includes(file.type)){addPhotos(files);return;}
  if(!['video/mp4','video/quicktime','video/webm'].includes(file.type)||file.size<1||file.size>50*1024*1024){
   setMessage(ar?'اختر صورة JPEG أو PNG أو WebP أو فيديو MP4/MOV/WebM حتى ٥٠ ميغابايت.':'Choose a JPEG, PNG, or WebP photo, or MP4/MOV/WebM video up to 50 MB.');return;
  }
  const selectedAt=++appraisalSequence.current;setVideo(file);setMessage('');
  try{
   const frame=await videoFrame(file);
   if(selectedAt!==appraisalSequence.current)return;
   if(photos.length<3){const preview=URL.createObjectURL(frame);photoPreviewUrls.current.add(preview);setPhotos(current=>current.length<3?[...current,{file:frame,preview}]:current);}
   await valuePhoto(frame,title.trim());
  }
  catch{setAppraisalNote(ar?'تعذر استخراج صورة من الفيديو؛ سيبقى الفيديو في المسودة.':'Could not inspect a frame; the video remains in the draft.');}
 }
 async function submit(){
  if(mode==='sell'){
   const amount=Number(price),qty=Number(quantity);
   if(!title.trim()||!(city||listingCity).trim()||photos.length<1||photos.length>3||!Number.isFinite(amount)||amount<1||amount>10000000||!Number.isInteger(qty)||qty<1||qty>100000){
    setMessage(ar?'تحقق من البيانات وأضف صورة أو فيديو للمنتج.':'Check the details and add product media.');return;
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
   if(!title.trim()||!(city||listingCity).trim()||photos.length<1||photos.length>3||!Number.isFinite(amount)||amount<1||amount>10000000||!Number.isInteger(qty)||qty<1||qty>100000){
    setMessage(ar?'تحقق من البيانات وأضف صورة أو فيديو للمنتج.':'Check the details and add product media.');return;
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
   const allImageUrls=uploadedImageUrls;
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
   const r=await db.from('listings').insert({owner_id:session.user.id,title,brand:'',market_category:category,quantity:qty,model:title,condition,price_piasters:Math.round(amount*100),city:city||listingCity,description,image_url:allImageUrls[0],image_urls:allImageUrls,video_url:videoUrl,is_sample:false,seller_type:'c2c',status:'active'}).select('id').single();
   if(r.error&&uploadedVideoPath)await db.storage.from('listing-videos').remove([uploadedVideoPath]);
   if(r.error&&uploadedImagePaths.length)await db.storage.from('review-media').remove(uploadedImagePaths);
   if(r.error||!r.data){setMessage(ar?'تعذر إرسال الإعلان.':'Unable to submit listing.');return;}
   for(const selectedPhoto of photos){URL.revokeObjectURL(selectedPhoto.preview);photoPreviewUrls.current.delete(selectedPhoto.preview);}
   setPhotos([]);setDescription('');setVideo(null);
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
    <label>{ar?'الفئة':'Category'}<select className="field" value={category} onChange={e=>{manualFields.current.add('category');setCategory(e.target.value as MarketCategory);}}>{marketCategories.map(c=><option key={c} value={c}>{categoryNames[c][locale]}</option>)}</select></label>
    <label>{ar?'الحالة الظاهرية':'Visible condition'}<select className="field" value={condition} onChange={e=>{manualFields.current.add('condition');setCondition(e.target.value as ListingCondition);}}>
     <option value="like_new">{ar?'ممتازة':'Like new'}</option><option value="good">{ar?'جيدة':'Good'}</option><option value="fair">{ar?'مستعملة':'Worn'}</option><option value="unknown">{ar?'غير محددة':'Not sure'}</option>
    </select></label>
    <label>{ar?'اسم المنتج':'Product name'}<input className="field" value={title} onChange={e=>{manualFields.current.add('title');setTitle(e.target.value);}}/></label>
    <label>{ar?'المواصفات':'Specs'}<textarea className="field" rows={2} value={description} onChange={e=>{manualFields.current.add('description');setDescription(e.target.value);}}/></label>
    <label>{ar?'عدد القطع':'Quantity'}<input className="field" type="number" min="1" max="100000" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>
    <label>{ar?`سعر البداية (${currency})`:`Starting price (${currency})`}<input className="field" type="number" min="1" value={price} onChange={e=>{manualFields.current.add('price');setPrice(e.target.value);}}/></label>
    <label>{ar?'المدينة':'City'}<input className="field" value={city||listingCity} onChange={e=>setCity(e.target.value)}/></label>
    <div className="listing-photo-upload"><span className="listing-photo-label">{ar?'صورة أو فيديو للمنتج':'Product photo or video'}</span>
     <div className="actions">
      <label className="primary listing-photo-picker"><Camera size={18}/>{ar?'التقط أو ارفع صورة / فيديو':'Take or upload photo / video'}
       <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" capture="environment" disabled={busy} onChange={e=>{void addMedia(e.target.files);e.currentTarget.value='';}}/>
      </label>
      <button type="button" className={'secondary sell-voice-button'+(listening?' is-listening':'')} onPointerDown={e=>{e.preventDefault();startVoice();}} onPointerUp={stopVoice} onPointerCancel={stopVoice} onPointerLeave={e=>{if(e.buttons)stopVoice();}} onKeyDown={e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();startVoice();}}} onKeyUp={e=>{if(e.key===' '||e.key==='Enter')stopVoice();}} aria-pressed={listening}>
       <Mic size={17}/>{listening?(ar?'تحدث الآن · ٣ ثوانٍ كحد أقصى':'Speak now · max 3 seconds'):(ar?'قلها بصوتك · اضغط مطولًا':'Hold to speak · up to 3 seconds')}
      </button>
     </div>
     {photos.length>0&&<div className="listing-photo-grid">{photos.map((photo,index)=><div className="listing-photo-thumb" key={`${photo.file.name}-${photo.file.lastModified}-${index}`}>
      <Image src={photo.preview} width={360} height={360} unoptimized alt={ar?`معاينة الصورة ${index+1}`:`Product photo ${index+1} preview`}/>
      <button type="button" className="pill" aria-label={ar?'إزالة الصورة':'Remove photo'} onClick={()=>{URL.revokeObjectURL(photo.preview);photoPreviewUrls.current.delete(photo.preview);setPhotos(photos.filter((_,i)=>i!==index));}}><X size={15}/></button>
     </div>)}</div>}
     <p className="muted">{ar?'التقييم التلقائي يعمل في الخلفية. صورة حتى ٤ ميغابايت أو فيديو حتى ٥٠ ميغابايت.':'Auto-fill runs in the background. Photos up to 4 MB; video up to 50 MB.'}</p>
     {video&&<p className="muted">{ar?'الفيديو المحدد: ':'Selected video: '}{video.name}</p>}
     {appraisalNote&&<p className="muted" aria-live="polite">{appraisalNote}</p>}
    </div>
   </>}
   {mode==='sell'&&<LegalConsent checked={consent} onChange={setConsent}/>}
   <button className="primary sell-publish" disabled={busy} onClick={()=>void submit()}>{mode==='sell'?(ar?'انشر إعلانك':'Publish listing'):(ar?'إرسال':'Submit')}</button>
   {mode==='sell'&&!ready&&showPublishAuth&&<section ref={publishAuth} className="publish-auth-panel" aria-labelledby="publish-auth-title">
    <div><p className="eyebrow">{ar?'الخطوة الأخيرة':'FINAL STEP'}</p><h2 id="publish-auth-title">{ar?'سجّل الدخول لمتابعة النشر':'Sign in to publish'}</h2><p className="muted">{ar?'لا يوجد عربون مسبق. أكمل تسجيل الدخول لنشر الإعلان.':'No upfront deposit. Complete sign-in to publish the listing.'}</p></div>
    <PhoneAuth allowSignup={consent}/><EmailAuth canContinue={consent}/><PasskeyAction canContinue={consent}/><SocialSignIn canContinue={consent}/>
   </section>}
  </>:<><LegalConsent checked={consent} onChange={setConsent}/><PhoneAuth allowSignup={consent}/><EmailAuth canContinue={consent}/><PasskeyAction canContinue={consent}/><SocialSignIn canContinue={consent}/></>}{message&&<p role="status">{message}</p>}</section></main>;
}
