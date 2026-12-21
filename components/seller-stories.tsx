/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
'use client';
import { useEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { useActionSheet } from './action-sheet';

type Story={id:string;owner_id:string;video_url:string;caption:string;created_at:string};
export function SellerStories(){
 const ar=useLocale()==='ar',openAction=useActionSheet();
 const [stories,setStories]=useState<Story[]>([]),[viewer,setViewer]=useState<Story|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const fileInput=useRef<HTMLInputElement>(null),dialog=useRef<HTMLDialogElement>(null);
 async function load(){
  const db=getSupabase();if(!db)return;
  const {data}=await db.from('seller_stories').select('id,owner_id,video_url,caption,created_at').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(24);
  setStories((data||[]) as Story[]);
 }
 useEffect(()=>{const initial=window.setTimeout(()=>void load(),0);const timer=window.setInterval(()=>void load(),60000);return()=>{clearTimeout(initial);clearInterval(timer);};},[]);
 useEffect(()=>{if(viewer&&!dialog.current?.open)dialog.current?.showModal();if(!viewer&&dialog.current?.open)dialog.current.close();},[viewer]);
 async function add(file?:File){
  if(!file)return;
  const db=getSupabase();if(!db){setMessage(ar?'خدمة القصص غير متاحة.':'Stories are unavailable.');return;}
  const {data:{user}}=await db.auth.getUser();
  if(!user){openAction({kind:'account'});return;}
  if(!['video/mp4','video/quicktime','video/webm'].includes(file.type)||file.size<1||file.size>25*1024*1024){
   setMessage(ar?'اختر فيديو MP4 أو MOV أو WebM حتى ٢٥ ميغابايت.':'Choose an MP4, MOV or WebM clip up to 25 MB.');return;
  }
  const preview=URL.createObjectURL(file);
  const duration=await new Promise<number>(resolve=>{const video=document.createElement('video');video.preload='metadata';video.onloadedmetadata=()=>resolve(video.duration);video.onerror=()=>resolve(Infinity);video.src=preview;});
  URL.revokeObjectURL(preview);
  if(duration>15.5){setMessage(ar?'مدة الستوري يجب ألا تتجاوز ١٥ ثانية.':'Stories must be 15 seconds or shorter.');return;}
  setBusy(true);setMessage('');
  const path=user.id+'/'+crypto.randomUUID()+(file.type==='video/quicktime'?'.mov':file.type==='video/webm'?'.webm':'.mp4');
  try{
   const upload=await db.storage.from('seller-stories').upload(path,file,{upsert:false,contentType:file.type,cacheControl:'86400'});
   if(upload.error)throw upload.error;
   const url=db.storage.from('seller-stories').getPublicUrl(path).data.publicUrl;
   const {error}=await db.from('seller_stories').insert({owner_id:user.id,video_url:url,caption:'',expires_at:new Date(Date.now()+24*60*60*1000).toISOString()});
   if(error){await db.storage.from('seller-stories').remove([path]);throw error;}
   await load();setMessage(ar?'ستوريك متاح لمدة ٢٤ ساعة.':'Your story is live for 24 hours.');
  }catch{setMessage(ar?'تعذر نشر الستوري. تحقق من تطبيق تحديث قاعدة البيانات.':'Could not publish the story. Check that its database migration is applied.');}
  finally{setBusy(false);}
 }
 return <><div className="seller-stories" aria-label={ar?'فيديوهات البائعين':'Seller stories'}>
  <input className="story-file-input" ref={fileInput} type="file" accept="video/mp4,video/quicktime,video/webm" capture="environment" disabled={busy} tabIndex={-1} aria-hidden="true" onChange={e=>{void add(e.target.files?.[0]);e.currentTarget.value='';}}/>
  <button className="story-bubble story-add" type="button" disabled={busy} onClick={()=>fileInput.current?.click()} aria-label={ar?'أضف ستوريك':'Add your story'}>
   <span className="story-add-icon"><Plus size={19}/></span><small>{ar?'+ ستوريك':'+ Your story'}</small>
  </button>
  {stories.map(story=><button className="story-bubble" key={story.id} type="button" onClick={()=>setViewer(story)} aria-label={ar?'شاهد ستوري':'Watch story'}>
   <span className="story-ring">{story.owner_id===stories[0]?.owner_id?'ف':'•'}</span><small>{story.owner_id===stories[0]?.owner_id?(ar?'بائع':'Seller'):(ar?'متجر':'Shop')}</small>
  </button>)}
 </div>
 {message&&<p className="story-status" role="status">{message}</p>}
 <dialog ref={dialog} className="story-viewer" onClick={e=>{if(e.target===e.currentTarget)setViewer(null);}}>
  {viewer&&<div><button className="story-close" onClick={()=>setViewer(null)} aria-label={ar?'إغلاق':'Close'}><X size={20}/></button>
   <video src={viewer.video_url} autoPlay controls playsInline onEnded={()=>setViewer(null)}/>
   <a href={'/profile/'+viewer.owner_id}>{ar?'عرض الملف':'View profile'}</a>
  </div>}
 </dialog></>;
}
