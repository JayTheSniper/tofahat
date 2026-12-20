'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
export function ProfileEditor(){
 const ar=useLocale()==='ar';
 const [id,setId]=useState(''),[name,setName]=useState(''),[message,setMessage]=useState('');
 useEffect(()=>{
  const db=getSupabase();if(!db)return;
  let active=true;
  async function load(){
   const {data:{user}}=await db!.auth.getUser();if(!user||!active)return;
   setId(user.id);
   const {data}=await db!.from('profiles').select('display_name').eq('id',user.id).maybeSingle();
   if(active)setName(data?.display_name||'');
  }
  void load();return ()=>{active=false;};
 },[]);
 async function save(){
  const db=getSupabase();if(!db||!id||!name.trim())return;
  const {error}=await db.from('profiles').update({display_name:name.trim(),updated_at:new Date().toISOString()}).eq('id',id);
  setMessage(error?(ar?'تعذر الحفظ.':'Unable to save.'):(ar?'تم الحفظ.':'Saved.'));
 }
 if(!id)return null;
 return <div className="grid gap-2"><label>{ar?'اسم الملف العام':'Public profile name'}
  <input className="field" maxLength={60} value={name} onChange={e=>setName(e.target.value)}/></label>
  <button className="secondary" disabled={!name.trim()} onClick={()=>void save()}>{ar?'حفظ':'Save'}</button>
  <Link className="pill" href={'/profile/'+id}>{ar?'عرض ملفي وتقييماتي':'View my profile and reviews'}</Link>
  {message&&<p role="status">{message}</p>}</div>;
}
