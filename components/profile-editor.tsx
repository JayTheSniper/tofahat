'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Camera, UserRound } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
export function ProfileEditor(){
 const ar=useLocale()==='ar';
 const [id,setId]=useState(''),[name,setName]=useState(''),[handle,setHandle]=useState(''),[avatar,setAvatar]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  let active=true;
  async function load(){
   const {data:{user}}=await db!.auth.getUser();if(!user||!active)return;
   setId(user.id);
   const {data}=await db!.from('profiles').select('display_name,avatar_url,handle').eq('id',user.id).maybeSingle();
   const providerAvatar=user.user_metadata?.avatar_url||user.user_metadata?.picture;
   const photo=data?.avatar_url||(typeof providerAvatar==='string'&&/^https:\/\//.test(providerAvatar)?providerAvatar:'');
   if(active){setName(data?.display_name||'');setHandle(data?.handle||'');setAvatar(photo);}
   if(!data?.avatar_url&&photo)void db!.from('profiles').update({avatar_url:photo}).eq('id',user.id);
  }
  void load();return ()=>{active=false;};
 },[]);
 async function save(){
  const db=getSupabase();if(!db||!id||!name.trim())return;
  const normalized=handle.trim().replace(/^@/,'').toLowerCase();
  if(!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(normalized)){setMessage(ar?'استخدم ٣–٣٢ حرفاً من الإنجليزية أو الأرقام و . _ -.':'Use 3–32 lowercase letters, numbers, or . _ -.');return;}
  const {error}=await db.from('profiles').update({display_name:name.trim(),handle:normalized,updated_at:new Date().toISOString()}).eq('id',id);
  setMessage(error?(error.code==='23505'?(ar?'اسم المستخدم مستخدم.':'That username is already taken.'):(ar?'تعذر الحفظ.':'Unable to save.')):(ar?'تم الحفظ.':'Saved.'));
 }
 async function uploadAvatar(file:File){
  const db=getSupabase();if(!db||!id)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<1||file.size>4*1024*1024){
   setMessage(ar?'اختر صورة JPEG أو PNG أو WebP بحجم أقل من ٤ ميغابايت.':'Choose a JPEG, PNG or WebP image under 4 MB.');return;
  }
  setBusy(true);setMessage('');
  try{
   const extension=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
   const path=id+'/avatar.'+extension;
   const uploaded=await db.storage.from('profile-photos').upload(path,file,{upsert:true,contentType:file.type,cacheControl:'3600'});
   if(uploaded.error)throw uploaded.error;
   const url=db.storage.from('profile-photos').getPublicUrl(path).data.publicUrl+'?v='+Date.now();
   const saved=await db.from('profiles').update({avatar_url:url,updated_at:new Date().toISOString()}).eq('id',id);
   if(saved.error)throw saved.error;
   setAvatar(url);setMessage(ar?'تم تحديث صورة الملف.':'Profile photo updated.');
  }catch{setMessage(ar?'تعذر رفع الصورة. تحقق من إعدادات تخزين الصور.':'Could not upload the photo. Check profile photo storage setup.');}
  finally{setBusy(false);}
 }
 if(!id)return null;
 return <div className="grid gap-2"><div className="profile-photo-editor">{avatar?<Image className="profile-avatar" src={avatar} alt={ar?'صورة الملف':'Profile photo'} width={64} height={64} unoptimized/>:<span className="profile-avatar-empty"><UserRound size={27}/></span>}<label className="secondary profile-photo-picker"><Camera size={16}/>{ar?'غيّر الصورة':'Change photo'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void uploadAvatar(file);e.currentTarget.value='';}}/></label></div><label>{ar?'اسم الملف العام':'Public profile name'}
  <input className="field" maxLength={60} value={name} onChange={e=>setName(e.target.value)}/></label>
  <label>{ar?'اسم المستخدم':'Username'}<input className="field" dir="ltr" maxLength={33} value={'@'+handle} onChange={e=>setHandle(e.target.value.replace(/^@/,''))} placeholder="@yourname"/></label>
  <button className="secondary" disabled={!name.trim()} onClick={()=>void save()}>{ar?'حفظ':'Save'}</button>
  <Link className="pill" href={'/@'+handle}>{ar?'عرض ملفي وتقييماتي':'View my profile and reviews'}</Link>
  {message&&<p role="status">{message}</p>}</div>;
}
