'use client';
import { useEffect, useState } from 'react';
import { useLocale } from './site';
import { SocialSignIn } from './social-sign-in';
import { getSupabase } from '@/lib/supabase';
import { words } from '@/lib/market';
import { marketCategories, categoryNames, type MarketCategory } from '@/lib/market-categories';
export function AccountForm({mode}:{mode:'admin'|'sell'}) {
  const locale=useLocale(), w=words[locale];
  const [email,setEmail]=useState(''),[code,setCode]=useState(''),[sent,setSent]=useState(false);
  const [message,setMessage]=useState(''),[title,setTitle]=useState(''),[price,setPrice]=useState('');
  const [city,setCity]=useState(''),[image,setImage]=useState(''),[ready,setReady]=useState(false);
  const [category,setCategory]=useState<MarketCategory>('electronics'),[quantity,setQuantity]=useState('1');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    const db=getSupabase();if(!db)return;
    let active=true;
    void db.auth.getSession().then(({data})=>{if(active&&data.session)setReady(true);});
    return ()=>{active=false;};
  },[]);
  async function authenticate(verify:boolean) {
    const db=getSupabase(); if(!db){setMessage(w.unavailable);return;}
    setBusy(true);
    try {
      const r=verify?await db.auth.verifyOtp({email,token:code,type:'email'}):await db.auth.signInWithOtp({email});
      if(r.error) setMessage(w.error);
      else if(verify){setReady(true);setMessage('');}
      else {setSent(true);setMessage(w.sent);}
    } finally{setBusy(false);}
  }
  async function proceed() {
    const db=getSupabase(); if(!db){setMessage(w.unavailable);return;}
    setBusy(true);
    try {
      const {data:{session}}=await db.auth.getSession();
      const user=session?.user;
      if(!user||!session){setMessage(w.signInRequired);return;}
      if(mode==='admin') {
        const response=await fetch('/api/admin',{headers:{Authorization:'Bearer '+session.access_token}});
        setMessage(response.ok?(locale==='ar'?'تم التحقق من صلاحية الإدارة.':'Administrator access verified.'):w.error);
        return;
      }
      const amount=Number(price);
      if(!Number.isInteger(Number(quantity))||Number(quantity)<1||Number(quantity)>100000||!title.trim()||!city.trim()||!/^https:\/\//.test(image)||!Number.isFinite(amount)||amount<1){setMessage(w.invalid);return;}
      const r=await db.from('listings').insert({owner_id:user.id,title,brand:'',market_category:category,quantity:Number(quantity),model:title,condition:'good',price_piasters:Math.round(amount*100),city,description:'',image_url:image,image_urls:[image],is_sample:false,seller_type:'c2c',status:'active'});
      setMessage(r.error?w.error:(locale==='ar'?'تم استلام الإعلان للمراجعة والاعتماد قبل النشر.':'Listing submitted for certification before publication.'));
    } finally {setBusy(false);}
  }
  return <main><h1 className="text-3xl font-black mt-6">{mode==='admin'?w.admin:w.sell}</h1>
    <section className="panel grid gap-3">
      {!ready?<><h2>{w.signin}</h2><SocialSignIn/>
        <input className="field" type="email" placeholder={w.email} value={email} onChange={e=>setEmail(e.target.value)} />
        {sent&&<input className="field" placeholder={w.code} value={code} onChange={e=>setCode(e.target.value)} />}
        <button className="primary" disabled={busy||!email||(sent&&!code)} onClick={()=>void authenticate(sent)}>{sent?w.verify:w.send}</button>
        <button className="secondary" onClick={()=>setReady(true)}>{w.submit}</button>
      </>:<>
        {mode==='sell'&&<>
          <label>{locale==='ar'?'نوع المنتج':'Product category'}
           <select className="field" value={category} onChange={e=>setCategory(e.target.value as MarketCategory)}>
            {marketCategories.map(c=><option key={c} value={c}>{categoryNames[c][locale]}</option>)}
           </select>
          </label>
          <input className="field" placeholder={locale==='ar'?'اسم المنتج أو الموديل':'Product name or model'} value={title} onChange={e=>setTitle(e.target.value)} />
          <input className="field" type="number" min="1" max="100000" value={quantity} onChange={e=>setQuantity(e.target.value)} aria-label={locale==='ar'?'عدد القطع':'Quantity'}/>
          <input className="field" type="number" placeholder={locale==='ar'?'السعر بالجنيه المصري':'Price in EGP'} value={price} onChange={e=>setPrice(e.target.value)} />
          <input className="field" placeholder={locale==='ar'?'المدينة':'City'} value={city} onChange={e=>setCity(e.target.value)} />
          <input className="field" type="url" placeholder="https://" value={image} onChange={e=>setImage(e.target.value)} />
        </>}
        <button className="primary" disabled={busy} onClick={()=>void proceed()}>{w.submit}</button>
      </>}
      {message&&<p role="status">{message}</p>}
    </section></main>;
}
