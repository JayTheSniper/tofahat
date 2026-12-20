'use client';
import { useEffect, useState } from 'react';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { PhoneAuth } from './phone-auth';
import { PasskeyAction } from './passkey-action';
import { SocialSignIn } from './social-sign-in';
import { marketCategories, categoryNames, type MarketCategory } from '@/lib/market-categories';
import { Video } from 'lucide-react';
import { LegalConsent } from './legal-consent';
export function AccountForm({mode}:{mode:'admin'|'sell'}){
 const locale=useLocale(),ar=locale==='ar';
 const [ready,setReady]=useState(false),[title,setTitle]=useState(''),[price,setPrice]=useState('');
 const [city,setCity]=useState(''),[image,setImage]=useState(''),[video,setVideo]=useState<File|null>(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [category,setCategory]=useState<MarketCategory>('electronics'),[quantity,setQuantity]=useState('1');
 const [appraisalNote,setAppraisalNote]=useState('');
 const [consent,setConsent]=useState(false);
 useEffect(()=>{
  if(mode!=='sell')return;
  const timer=window.setTimeout(()=>{
   try{
    const draft=JSON.parse(sessionStorage.getItem('fomodeal-sell-draft')||'null');
    if(!draft||typeof draft.title!=='string'||!Number.isFinite(draft.price)||draft.price<1)return;
    setTitle(draft.title.slice(0,80));setPrice(String(draft.price));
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
  const db=getSupabase();if(!db)return;
  void db.auth.getSession().then(({data})=>setReady(!!data.session));
  const {data:{subscription}}=db.auth.onAuthStateChange((_e,s)=>setReady(!!s));
  return ()=>subscription.unsubscribe();
 },[]);
 async function submit(){
  const db=getSupabase();if(!db)return;
  const {data:{session}}=await db.auth.getSession();
  if(!session){setReady(false);return;}
  setBusy(true);
  try{
   if(mode==='admin'){
    const r=await fetch('/api/admin',{headers:{Authorization:'Bearer '+session.access_token}});
    setMessage(r.ok?(ar?'تم التحقق من صلاحية الإدارة.':'Administrator verified.'):(ar?'غير مصرح.':'Forbidden.'));return;
   }
   const amount=Number(price),qty=Number(quantity);
   const imageUrls=image.split(/[\n,]+/).map(x=>x.trim()).filter(Boolean);
   if(!title.trim()||!city.trim()||imageUrls.length<1||imageUrls.length>3||imageUrls.some(x=>!/^https:\/\//i.test(x))||!Number.isFinite(amount)||amount<1||amount>10000000||!Number.isInteger(qty)||qty<1||qty>100000){
    setMessage(ar?'تحقق من بيانات المنتج وروابط الصور (حتى ٣).':'Check product details and add 1–3 HTTPS photo URLs.');return;
   }
   let videoUrl:string|null=null,uploadedPath:string|null=null;
   if(video){
    if(!['video/mp4','video/quicktime','video/webm'].includes(video.type)||video.size<1||video.size>50*1024*1024){
     setMessage(ar?'اختر فيديو MP4 أو MOV أو WebM بحجم لا يتجاوز ٥٠ ميغابايت.':'Choose an MP4, MOV, or WebM video up to 50 MB.');return;
    }
    const ext=video.type==='video/quicktime'?'mov':video.type==='video/webm'?'webm':'mp4';
    uploadedPath=session.user.id+'/'+crypto.randomUUID()+'.'+ext;
    const uploaded=await db.storage.from('listing-videos').upload(uploadedPath,video,{upsert:false,contentType:video.type,cacheControl:'3600'});
    if(uploaded.error){setMessage(ar?'تعذر رفع الفيديو. قد يحتاج تخزين الفيديو إلى تفعيل من إعدادات قاعدة البيانات.':'Video upload failed. Product video storage may need its database migration.');return;}
    videoUrl=db.storage.from('listing-videos').getPublicUrl(uploadedPath).data.publicUrl;
   }
   const r=await db.from('listings').insert({owner_id:session.user.id,title,brand:'',market_category:category,quantity:qty,model:title,condition:'good',price_piasters:Math.round(amount*100),city,description:'',image_url:imageUrls[0],image_urls:imageUrls,video_url:videoUrl,is_sample:false,seller_type:'c2c',status:'active'}).select('id').single();
   if(r.error&&uploadedPath)await db.storage.from('listing-videos').remove([uploadedPath]);
   if(r.error||!r.data){setMessage(ar?'تعذر إرسال الإعلان.':'Unable to submit listing.');return;}
   setMessage(ar?'أُرسل الإعلان للمراجعة والاعتماد.':'Listing submitted for review.');
   if(!videoUrl){
    try{
     const generated=await fetch('/api/ai/reel',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({listingId:r.data.id,imageUrls,locale})});
     const result=await generated.json() as {videoUrl?:string;error?:string};
     if(generated.ok&&result.videoUrl)setMessage(ar?'تم نشر الإعلان وتجهيز فيديو المنتج.':'Listing published and product reel generated.');
     else if(generated.status===503)setMessage(ar?'نُشر الإعلان؛ توليد الفيديو يحتاج إعداد مزوّد الفيديو في الخادم.':'Listing published. AI reel generation needs a configured video provider.');
     else setMessage(ar?'نُشر الإعلان؛ تعذر توليد الفيديو حالياً.':'Listing published. Reel generation is temporarily unavailable.');
    }catch{setMessage(ar?'نُشر الإعلان؛ تعذر الاتصال بمولّد الفيديو.':'Listing published. Could not reach the video generator.');}
   }
  }finally{setBusy(false);}
 }
 return <main className="form-page"><h1>{mode==='sell'?(ar?'اعرض للبيع':'Sell an item'):(ar?'الإدارة':'Administration')}</h1>
  <section className="account-section">{!ready?<><LegalConsent checked={consent} onChange={setConsent}/><PhoneAuth allowSignup={consent}/><PasskeyAction/><SocialSignIn canContinue={consent}/></>:<>
   {mode==='sell'&&<>
    {appraisalNote&&<p className="muted">{appraisalNote}</p>}
    <label>{ar?'الفئة':'Category'}<select className="field" value={category} onChange={e=>setCategory(e.target.value as MarketCategory)}>{marketCategories.map(c=><option key={c} value={c}>{categoryNames[c][locale]}</option>)}</select></label>
    <label>{ar?'اسم المنتج':'Product name'}<input className="field" value={title} onChange={e=>setTitle(e.target.value)}/></label>
    <label>{ar?'عدد القطع':'Quantity'}<input className="field" type="number" min="1" max="100000" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>
    <label>{ar?'السعر بالجنيه':'Price in EGP'}<input className="field" type="number" min="1" value={price} onChange={e=>setPrice(e.target.value)}/></label>
    <label>{ar?'المدينة':'City'}<input className="field" value={city} onChange={e=>setCity(e.target.value)}/></label>
    <label>{ar?'روابط صور المنتج (١–٣، مفصولة بفاصلة أو سطر)':'Product image URLs (1–3, comma or line separated)'}<input className="field" type="text" placeholder="https://cdn.example.com/product.jpg" value={image} onChange={e=>setImage(e.target.value)}/></label>
    <label className="optional-video-field"><span><Video size={17}/>{ar?'فيديو المنتج · اختياري':'Product video · optional'}</span>
     <input className="field" type="file" accept="video/mp4,video/quicktime,video/webm" onChange={e=>setVideo(e.target.files?.[0]||null)}/>
    </label>
    <p className="muted">{video?video.name:(ar?'فيديو قصير من البائع، MP4/MOV/WebM حتى ٥٠ ميغابايت.':'Seller-recorded MP4/MOV/WebM, up to 50 MB.')}</p>
   </>}
   <button className="primary" disabled={busy} onClick={()=>void submit()}>{ar?'إرسال':'Submit'}</button>
  </>}{message&&<p role="status">{message}</p>}</section></main>;
}
