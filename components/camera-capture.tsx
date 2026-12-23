'use client';
import { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { useLocale } from './site';

export function CameraCapture({onCapture,disabled=false}:{onCapture:(file:File)=>void;disabled?:boolean}){
 const ar=useLocale()==='ar';
 const dialog=useRef<HTMLDialogElement>(null),video=useRef<HTMLVideoElement>(null);
 const stream=useRef<MediaStream|null>(null),generation=useRef(0);
 const [state,setState]=useState<'loading'|'ready'|'unavailable'>('loading');
 function release(){
  generation.current++;
  stream.current?.getTracks().forEach(track=>track.stop());stream.current=null;
  if(video.current)video.current.srcObject=null;
 }
 useEffect(()=>()=>{generation.current++;stream.current?.getTracks().forEach(track=>track.stop());},[]);
 async function open(){
  dialog.current?.showModal();setState('loading');
  const current=++generation.current;
  try{
   if(!navigator.mediaDevices?.getUserMedia){setState('unavailable');return;}
   const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(current!==generation.current||!dialog.current?.open){media.getTracks().forEach(track=>track.stop());return;}
   stream.current=media;
   if(!video.current){release();setState('unavailable');return;}
   video.current.srcObject=media;await video.current.play();
   if(current===generation.current)setState('ready');
  }catch{if(current===generation.current){release();setState('unavailable');}}
 }
 function take(){
  const element=video.current;if(!element?.videoWidth||!element.videoHeight)return;
  const canvas=document.createElement('canvas'),scale=Math.min(1,1280/Math.max(element.videoWidth,element.videoHeight));
  canvas.width=Math.round(element.videoWidth*scale);canvas.height=Math.round(element.videoHeight*scale);
  const context=canvas.getContext('2d');if(!context){setState('unavailable');return;}
  context.drawImage(element,0,0,canvas.width,canvas.height);
  const current=generation.current;
  canvas.toBlob(blob=>{
   if(!blob||current!==generation.current||!dialog.current?.open)return;
   dialog.current.close();onCapture(new File([blob],'product-photo.jpg',{type:'image/jpeg'}));
  },'image/jpeg',.86);
 }
 return <>
  <button type="button" className="sell-camera-primary" disabled={disabled} onClick={()=>void open()}>
   <Camera size={20}/>{ar?'افتح الكاميرا وصوّر منتجك':'Open camera and take a photo'}
  </button>
  <dialog ref={dialog} className="action-sheet camera-capture-sheet" onClose={release}
   onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
   <div className="sheet-inner">
    <div className="sheet-header"><strong>{ar?'صورة المنتج':'Product photo'}</strong>
     <button type="button" className="pill" onClick={()=>dialog.current?.close()} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button>
    </div>
    <video ref={video} className="camera-live-preview" autoPlay muted playsInline aria-label={ar?'معاينة الكاميرا':'Camera preview'}/>
    {state==='loading'&&<p role="status">{ar?'جارٍ فتح الكاميرا…':'Opening camera…'}</p>}
    {state==='ready'?<button type="button" className="primary" onClick={take}><Camera size={19}/>{ar?'التقط الصورة':'Take photo'}</button>:
     state==='unavailable'&&<>
      <p className="muted" role="status">{ar?'الكاميرا غير متاحة. يمكنك اختيار صورة من جهازك.':'Camera unavailable. You can choose a photo from your device.'}</p>
      <label className="sell-gallery-action camera-file-fallback">{ar?'اختر صورة':'Choose a photo'}
       <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={e=>{
        const file=e.currentTarget.files?.[0];if(!file)return;
        dialog.current?.close();onCapture(file);e.currentTarget.value='';
       }}/>
      </label>
     </>}
   </div>
  </dialog>
 </>;
}
