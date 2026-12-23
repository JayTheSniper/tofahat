'use client';
import { useState } from 'react';
import { Film } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';

export function ReelAction({listingId,imageUrl,onComplete}:{listingId:string;imageUrl:string;onComplete:()=>Promise<void>}){
 const ar=useLocale()==='ar';const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 async function generate(){
  const db=getSupabase();if(!db)return;
  setBusy(true);setMessage('');
  try{
   const {data:{session}}=await db.auth.getSession();if(!session)throw Error();
   const response=await fetch('/api/ai/reel',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},
    body:JSON.stringify({listingId,imageUrls:[imageUrl],locale:ar?'ar':'en'}),signal:AbortSignal.timeout(55000)});
   if(!response.ok){setMessage(response.status===503?(ar?'توليد الفيديو غير متاح حالياً.':'Video generation is currently unavailable.'):(ar?'تعذر توليد الفيديو. حاول مجدداً.':'Could not generate the reel. Please retry.'));return;}
   setMessage(ar?'الفيديو قيد التجهيز. حدّث الملف بعد قليل.':'Reel queued. Refresh the profile shortly.');
   await onComplete();
  }catch{setMessage(ar?'تعذر توليد الفيديو. حاول مجدداً.':'Could not generate the reel. Please retry.');}
  finally{setBusy(false);}
 }
 return <div className="reel-action"><button type="button" className="pill" disabled={busy||!imageUrl} onClick={()=>void generate()}><Film size={15}/>{busy?(ar?'جار التوليد…':'Generating…'):(ar?'أنشئ فيديو ٤ ثوانٍ':'Generate 4s reel')}</button>
  {message&&<small role="status">{message}</small>}</div>;
}
