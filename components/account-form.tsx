'use client';
import { CompactSignIn } from './compact-sign-in';
import { CameraCapture } from './camera-capture';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { marketCategories, categoryNames, type MarketCategory } from '@/lib/market-categories';
import { Camera, ImagePlus, Mic, Sparkles, X, ChevronDown, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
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
 const [category,setCategory]=useState<MarketCategory>('electronics'),[condition,setCondition]=useState<ListingCondition>('unknown'),[quantity,setQuantity]=useState('1');
 const [appraisalNote,setAppraisalNote]=useState('');
 const appraisalSequence=useRef(0),manualFields=useRef(new Set<string>());
 const speechRecognition=useRef<SpeechRecognitionLike|null>(null),speechTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const audioRecorder=useRef<MediaRecorder|null>(null),audioStream=useRef<MediaStream|null>(null),audioChunks=useRef<Blob[]>([]),voicePressed=useRef(false);
 const [listening,setListening]=useState(false);
 const [consent,setConsent]=useState(false);
 const [showPublishAuth,setShowPublishAuth]=useState(false);
 const [appraising,setAppraising]=useState(false),[detailsOpen,setDetailsOpen]=useState(false);
 const [publishedId,setPublishedId]=useState<string|null>(null),[auctionStarted,setAuctionStarted]=useState(false);
 const draftDialog=useRef<HTMLDialogElement>(null);
 function showDraft(){if(!draftDialog.current?.open)draftDialog.current?.showModal();}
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
  const {data:{subscription}}=db.auth.onAuthStateChange((_e,s)=>{setReady(!!s);if(s)setShowPublishAuth(false);});
  return ()=>subscription.unsubscribe();
 },[]);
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
  const request=++appraisalSequence.current;manualFields.current.clear();setAppraising(true);
  try{
   const body=new FormData();body.set('image',photo);body.set('hint',hint);body.set('locale',locale);
   const response=await fetch('/api/agent/valuate',{method:'POST',body,signal:AbortSignal.timeout(9000)});
   const result=await response.json() as {appraisal?:Appraisal};
   if(response.ok&&result.appraisal)applyAppraisal(result.appraisal,request);
   else if(request===appraisalSequence.current)setAppraisalNote(ar?'تعذر التقدير التلقائي؛ يمكنك مراجعة التفاصيل يدويًا.':'Automatic estimate unavailable; you can review the details manually.');
  }catch{if(request===appraisalSequence.current)setAppraisalNote(ar?'تعذر التقدير التلقائي؛ بقيت الصورة محفوظة في المسودة.':'Automatic estimate unavailable; your photo remains in the draft.');}
  finally{if(request===appraisalSequence.current)setAppraising(false);}
 }
 async function parseVoice(transcript:string){
  showDraft();
  const request=++appraisalSequence.current;manualFields.current.clear();setAppraising(true);
  try{
   const response=await fetch('/api/agent/parse-listing',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({transcript,locale}),signal:AbortSignal.timeout(9000)});
   const result=await response.json() as {appraisal?:Appraisal};
   if(response.ok&&result.appraisal)applyAppraisal(result.appraisal,request);
   else if(request===appraisalSequence.current)setAppraisalNote(ar?'تعذر تحويل الصوت إلى مسودة. أعد المحاولة أو عدّل الحقول.':'Could not turn speech into a draft. Try again or edit the fields.');
  }catch{if(request===appraisalSequence.current)setAppraisalNote(ar?'تعذر الاتصال بمحلل الصوت.':'Could not reach the voice parser.');}
  finally{if(request===appraisalSequence.current)setAppraising(false);}
 }
 async function parseVoiceAudio(blob:Blob){
  showDraft();
  const request=++appraisalSequence.current;manualFields.current.clear();setAppraising(true);
  try{
   const body=new FormData();body.set('audio',blob,'voice-listing.'+(blob.type.includes('mp4')?'m4a':blob.type.includes('ogg')?'ogg':'webm'));body.set('locale',locale);
   const response=await fetch('/api/agent/parse-listing',{method:'POST',body,signal:AbortSignal.timeout(12000)});
   const result=await response.json() as {appraisal?:Appraisal};
   if(response.ok&&result.appraisal)applyAppraisal(result.appraisal,request);
   else if(request===appraisalSequence.current)setAppraisalNote(ar?'تعذر تحليل التسجيل؛ راجع الحقول أو جرّب الإملاء الصوتي.':'Audio could not be parsed. Review the fields or try speech dictation.');
  }catch{if(request===appraisalSequence.current)setAppraisalNote(ar?'تعذر تحليل التسجيل الصوتي.':'Could not process the audio recording.');}
  finally{if(request===appraisalSequence.current)setAppraising(false);}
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
 function addPhotos(files:FileList|File[]|null,fresh=false){
  if(!files?.length)return;
  const selected=Array.from(files);
  const invalid=selected.find(file=>!imageTypes.includes(file.type)||file.size<1||file.size>maxImageBytes);
  if(invalid){setMessage(ar?'اختر صور JPEG أو PNG أو WebP، بحجم أقصى ٤ ميغابايت للصورة.':'Use JPEG, PNG or WebP photos up to 4 MB each.');return;}
  const existing=fresh?[]:photos;
  const available=Math.max(0,3-existing.length),added=selected.slice(0,available).map(file=>{
   const preview=URL.createObjectURL(file);photoPreviewUrls.current.add(preview);return {file,preview};
  });
  setPhotos([...existing,...added]);
  if(added.length)showDraft();
  setMessage(existing.length+selected.length>3?(ar?'يمكن إضافة ٣ صور كحد أقصى.':'You can add up to 3 photos.'):'');
  if(added[0])void valuePhoto(added[0].file,fresh?'':title.trim());
 }
 function beginCapture(files:FileList|File[]|null){
  const file=files?.[0];if(!file)return;
  const validImage=imageTypes.includes(file.type)&&file.size>0&&file.size<=maxImageBytes;
  const validVideo=['video/mp4','video/quicktime','video/webm'].includes(file.type)&&file.size>0&&file.size<=50*1024*1024;
  if(validImage||validVideo){
   appraisalSequence.current++;
   for(const photo of photos){URL.revokeObjectURL(photo.preview);photoPreviewUrls.current.delete(photo.preview);}
   setPhotos([]);setVideo(null);setTitle('');setPrice('');setCity('');setDescription('');setQuantity('1');
   setCategory('electronics');setCondition('unknown');setConsent(false);setDetailsOpen(false);setAppraisalNote('');setAppraising(false);
  }
  void addMedia(files,validImage||validVideo);
 }
 async function addMedia(files:FileList|File[]|null,fresh=false){
  const file=files?.[0];if(!file)return;
  if(imageTypes.includes(file.type)){addPhotos(files,fresh);return;}
  if(!['video/mp4','video/quicktime','video/webm'].includes(file.type)||file.size<1||file.size>50*1024*1024){
   setMessage(ar?'اختر صورة JPEG أو PNG أو WebP أو فيديو MP4/MOV/WebM حتى ٥٠ ميغابايت.':'Choose a JPEG, PNG, or WebP photo, or MP4/MOV/WebM video up to 50 MB.');return;
  }
  const selectedAt=++appraisalSequence.current;setVideo(file);setMessage('');setAppraising(true);showDraft();
  try{
   const frame=await videoFrame(file);
   if(selectedAt!==appraisalSequence.current)return;
   if(fresh||photos.length<3){const preview=URL.createObjectURL(frame);photoPreviewUrls.current.add(preview);setPhotos(current=>fresh?[{file:frame,preview}]:current.length<3?[...current,{file:frame,preview}]:current);}
   await valuePhoto(frame,fresh?'':title.trim());
  }
  catch{setAppraisalNote(ar?'تعذر استخراج صورة من الفيديو؛ سيبقى الفيديو في المسودة.':'Could not inspect a frame; the video remains in the draft.');}
  finally{if(selectedAt===appraisalSequence.current)setAppraising(false);}
 }
 async function submit(){
  if(mode==='sell'){
   const amount=Number(price),qty=Number(quantity);
   if(!title.trim()||!(city||listingCity).trim()||photos.length<1||photos.length>3||!Number.isFinite(amount)||amount<1||amount>10000000||!Number.isInteger(qty)||qty<1||qty>100000){
    setDetailsOpen(true);setMessage(ar?'أكمل الاسم والسعر والمدينة وأضف صورة للمنتج.':'Add a photo and complete the title, price and city.');return;
   }
   if(video&&(!['video/mp4','video/quicktime','video/webm'].includes(video.type)||video.size<1||video.size>50*1024*1024)){
    setMessage(ar?'اختر فيديو MP4 أو MOV أو WebM بحجم لا يتجاوز ٥٠ ميغابايت.':'Choose an MP4, MOV, or WebM video up to 50 MB.');return;
   }
   if(!consent){setMessage(ar?'وافق على الشروط لإرسال الإعلان.':'Accept the terms to publish this listing.');return;}
  }
  const db=getSupabase();if(!db){setMessage(ar?'الخدمة غير متاحة الآن.':'The service is currently unavailable.');return;}
  const {data:{session}}=await db.auth.getSession();
  if(!session){setReady(false);if(mode==='sell')setShowPublishAuth(true);return;}
  setBusy(true);
  let uploadedVideoPath:string|null=null,listingSaved=false;
  const uploadedImagePaths:string[]=[];
  try{
   if(mode==='admin'){
    const r=await fetch('/api/admin',{headers:{Authorization:'Bearer '+session.access_token}});
    setMessage(r.ok?(ar?'تم التحقق من صلاحية الإدارة.':'Administrator verified.'):(ar?'غير مصرح.':'Forbidden.'));return;
   }
   const amount=Number(price),qty=Number(quantity);
   if(!title.trim()||!(city||listingCity).trim()||photos.length<1||photos.length>3||!Number.isFinite(amount)||amount<1||amount>10000000||!Number.isInteger(qty)||qty<1||qty>100000){
    setDetailsOpen(true);setMessage(ar?'أكمل الاسم والسعر والمدينة وأضف صورة للمنتج.':'Add a photo and complete the title, price and city.');return;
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
   listingSaved=true;
   let started=false;
   try{
    const auction=await db.rpc('create_live_bidding_v2',{p_listing:r.data.id,p_start:Math.round(amount*100),p_minutes:5,p_delay:0});
    started=!auction.error&&!!auction.data;
   }catch{}
   setAuctionStarted(started);
   for(const selectedPhoto of photos){URL.revokeObjectURL(selectedPhoto.preview);photoPreviewUrls.current.delete(selectedPhoto.preview);}
   setPublishedId(r.data.id);draftDialog.current?.close();setShowPublishAuth(false);setDetailsOpen(false);
   setPhotos([]);setTitle('');setPrice('');setCity('');setDescription('');setVideo(null);setQuantity('1');setCondition('unknown');setConsent(false);setAppraisalNote('');
   setMessage('');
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
   if(!listingSaved&&uploadedVideoPath)try{await db.storage.from('listing-videos').remove([uploadedVideoPath]);}catch{}
   if(!listingSaved&&uploadedImagePaths.length)try{await db.storage.from('review-media').remove(uploadedImagePaths);}catch{}
   setMessage(ar?'حدث خطأ أثناء تجهيز الإعلان. حاول مجددًا.':'Something went wrong while preparing the listing. Try again.');
  }
  finally{setBusy(false);}
 }
 return <main className="form-page">
  {mode==='sell'?<>
   <header className="sell-capture-heading">
    <span className="sell-capture-kicker"><Sparkles size={15}/>{ar?'بيع ذكي':'Smart selling'}</span>
    <h1>{ar?'صوّر منتجك':'Capture your item'}</h1>
    <p>{ar?'صورة واحدة تكفي لبدء الإعلان. سنجهز التفاصيل لتراجعها.':'Start with one photo. We’ll prepare the details for your review.'}</p>
   </header>
   <section className="sell-capture-stage" aria-label={ar?'التقاط صورة المنتج':'Product capture'}>
    <div className="sell-viewfinder" aria-hidden="true">
     <span className="viewfinder-corner top-start"/><span className="viewfinder-corner top-end"/>
     <span className="viewfinder-corner bottom-start"/><span className="viewfinder-corner bottom-end"/>
     <span className="sell-viewfinder-icon"><Camera size={36} strokeWidth={1.5}/></span>
    </div>
    <CameraCapture disabled={busy} onCapture={file=>beginCapture([file])}/>
    <div className="sell-capture-alternatives">
     <label className="sell-gallery-action"><ImagePlus size={18}/>{ar?'صور أو فيديو':'Photos or video'}
      <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" disabled={busy}
       onChange={e=>{beginCapture(e.currentTarget.files);e.currentTarget.value='';}}/>
     </label>
     <button type="button" className={'sell-voice-action'+(listening?' is-listening':'')} disabled={busy}
      onClick={()=>{if(listening)stopVoice();else void startVoice();}} aria-pressed={listening}>
      <Mic size={18}/>{listening?(ar?'إيقاف التسجيل':'Stop recording'):(ar?'قولها بصوتك':'Speak your listing')}
     </button>
    </div>
    {(photos.length>0||title)&&<button type="button" className="sell-resume" onClick={showDraft}>{ar?'متابعة المسودة':'Resume draft'}</button>}
   </section>
   {publishedId&&<div className="sell-published" role="status"><CheckCircle2 size={21}/>
    <span>{auctionStarted?(ar?'بدأ المزاد المباشر':'Your live auction has started'):(ar?'حُفظ الإعلان. تحقّق من حالة المزاد ومتطلبات الفحص.':'Listing saved. Check the auction status and inspection requirements.')}</span>
    <Link href={'/listing/'+encodeURIComponent(publishedId)}>{ar?'عرض الإعلان':'View listing'}</Link>
    {!auctionStarted&&<Link href="/inspection">{ar?'متطلبات الفحص':'Inspection details'}</Link>}
   </div>}
   <dialog ref={draftDialog} className="action-sheet sell-draft-sheet" onClose={()=>setShowPublishAuth(false)}
    onClick={e=>{if(e.target===e.currentTarget&&!busy)draftDialog.current?.close();}}>
    <div className="sheet-inner">
     <div className="sheet-header"><strong>{showPublishAuth&&!ready?(ar?'الدخول للنشر':'Sign in to publish'):(ar?'راجع إعلانك':'Review your listing')}</strong>
      <button type="button" className="pill" disabled={busy} onClick={()=>draftDialog.current?.close()} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button>
     </div>
     {showPublishAuth&&!ready?<>
      <p className="muted">{ar?'أكمل الدخول للعودة إلى إعلانك.':'Sign in to return to your listing.'}</p>
      <CompactSignIn consent={consent}/>
      <button type="button" className="secondary" onClick={()=>setShowPublishAuth(false)}>{ar?'العودة للإعلان':'Back to listing'}</button>
     </>:<>
      <div className="sell-draft-summary">
       {photos[0]?<Image src={photos[0].preview} width={100} height={100} unoptimized alt={ar?'صورة المنتج':'Product photo'}/>:
        <span className="sell-draft-no-photo"><Camera size={25}/></span>}
       <div><span className="sell-draft-label">{ar?'مسودة المنتج':'Product draft'}</span>
        <h2 dir="auto">{title||(appraising?(ar?'جارٍ تجهيز العنوان…':'Preparing title…'):(ar?'أضف اسم المنتج':'Add a product name'))}</h2>
        <strong>{price?price+' '+currency:(ar?'أضف سعر البداية':'Add a starting price')}</strong>
       </div>
      </div>
      {appraising&&<p className="sell-draft-status" role="status"><Sparkles size={16}/>{ar?'نجهز التفاصيل تلقائياً…':'Preparing details automatically…'}</p>}
      {!appraising&&appraisalNote&&<p className="muted">{appraisalNote}</p>}
      {!photos.length&&<label className="sell-gallery-action sell-add-photo"><Camera size={18}/>{ar?'أضف صورة المنتج للنشر':'Add a product photo to publish'}
       <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={e=>{void addMedia(e.currentTarget.files);e.currentTarget.value='';}}/>
      </label>}
      <button type="button" className="sell-edit-toggle" aria-expanded={detailsOpen} aria-controls="sell-draft-details"
       onClick={()=>setDetailsOpen(!detailsOpen)}>{ar?'تعديل التفاصيل يدوياً':'Edit details manually'}<ChevronDown size={17} className={detailsOpen?'is-open':''}/></button>
      {detailsOpen&&<div className="sell-draft-fields" id="sell-draft-details">
       <label>{ar?'اسم المنتج':'Product name'}<input className="field" value={title} onChange={e=>{manualFields.current.add('title');setTitle(e.target.value);}}/></label>
       <label>{ar?'سعر البداية (EGP)':'Starting price (EGP)'}<input className="field" type="number" min="1" value={price} onChange={e=>{manualFields.current.add('price');setPrice(e.target.value);}}/></label>
       <label>{ar?'الفئة':'Category'}<select className="field" value={category} onChange={e=>{manualFields.current.add('category');setCategory(e.target.value as MarketCategory);}}>{marketCategories.map(c=><option key={c} value={c}>{categoryNames[c][locale]}</option>)}</select></label>
       <label>{ar?'الحالة الظاهرية':'Visible condition'}<select className="field" value={condition} onChange={e=>{manualFields.current.add('condition');setCondition(e.target.value as ListingCondition);}}>
        <option value="like_new">{ar?'ممتازة':'Like new'}</option><option value="good">{ar?'جيدة':'Good'}</option><option value="fair">{ar?'مستعملة':'Worn'}</option><option value="unknown">{ar?'غير محددة':'Not sure'}</option>
       </select></label>
       <label>{ar?'المواصفات':'Specs'}<textarea className="field" rows={3} value={description} onChange={e=>{manualFields.current.add('description');setDescription(e.target.value);}}/></label>
       <label>{ar?'عدد القطع':'Quantity'}<input className="field" type="number" min="1" max="100000" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>
       <label>{ar?'المدينة':'City'}<input className="field" value={city||listingCity} onChange={e=>setCity(e.target.value)}/></label>
       <div className="listing-photo-grid">{photos.map((photo,index)=><div className="listing-photo-thumb" key={photo.preview}>
        <Image src={photo.preview} width={180} height={180} unoptimized alt={ar?'صورة المنتج':'Product photo'}/>
        <button type="button" className="pill" aria-label={ar?'إزالة الصورة':'Remove photo'} onClick={()=>{URL.revokeObjectURL(photo.preview);photoPreviewUrls.current.delete(photo.preview);setPhotos(photos.filter((_,i)=>i!==index));}}><X size={15}/></button>
       </div>)}</div>
       {photos.length<3&&<label className="sell-gallery-action"><ImagePlus size={17}/>{ar?'أضف صورة':'Add photo'}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{void addMedia(e.currentTarget.files);e.currentTarget.value='';}}/>
       </label>}
      </div>}
      <p className="sell-auction-duration">{ar?'مدة المزاد ٥ دقائق ويبدأ فور النشر عند استيفاء متطلبات الفحص.':'The auction runs for 5 minutes and starts on publish when inspection requirements are met.'}</p>
      <LegalConsent checked={consent} onChange={setConsent}/>
      {message&&<p role="status">{message}</p>}
      <button type="button" className="primary sell-publish" disabled={busy||appraising} onClick={()=>void submit()}>
       {busy?(ar?'جارٍ النشر…':'Publishing…'):(ar?'انشر المزاد الآن ⚡':'Publish Live Now ⚡')}
      </button>
     </>}
    </div>
   </dialog>
  </>:<section className="account-section">
   {ready?<button className="primary" onClick={()=>void submit()}>{ar?'إرسال':'Submit'}</button>:
    <><LegalConsent checked={consent} onChange={setConsent}/><CompactSignIn consent={consent}/></>}
  </section>}
  {message&&<p role="status">{message}</p>}
 </main>;
}
