'use client';
import { CompactSignIn } from './compact-sign-in';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Copy, Crown, KeyRound, RefreshCw, Store, Upload } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { LegalConsent } from './legal-consent';
import { MerchantPos } from './merchant-pos';
import { MerchantSales } from './merchant-sales';
import { MerchantDailyServices } from './merchant-daily-services';
import { MerchantGrowthPitch } from './merchant-growth';
import { MerchantGiveawayManager } from './merchant-giveaway-manager';
import { MerchantHubOverview } from './merchant-hub-overview';
import { MerchantTradeInCredits } from './merchant-trade-in-credits';
import { MerchantBoostBudget } from './merchant-boost-budget';

type KeyRow={id:string;key_prefix:string;revoked_at:string|null;last_used_at:string|null;created_at:string};
type Account={id:string;store_name:string;platform:string;status:string};
export function MerchantPortal(){
 const ar=useLocale()==='ar';
 const [name,setName]=useState(''),[platform,setPlatform]=useState('shopify'),[feedUrl,setFeedUrl]=useState('');
 const [account,setAccount]=useState<Account|null>(null),[keys,setKeys]=useState<KeyRow[]>([]);
 const [secret,setSecret]=useState(''),[keyInput,setKeyInput]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[signedIn,setSignedIn]=useState(false),[consent,setConsent]=useState(false);
 const token=useCallback(async()=>{
  const db=getSupabase();if(!db)return null;
  const {data:{session}}=await db.auth.getSession();return session?.access_token||null;
 },[]);
 const refresh=useCallback(async()=>{
  const t=await token();if(!t)return;
  const r=await fetch('/api/merchant/keys',{headers:{Authorization:'Bearer '+t},cache:'no-store'});
  if(!r.ok)return;
  const data=await r.json() as {merchant:Account|null;keys:KeyRow[]};
  setAccount(data.merchant);setKeys(data.keys);
 },[token]);
 useEffect(()=>{const db=getSupabase();if(!db)return;void db.auth.getSession().then(({data})=>{setSignedIn(!!data.session);if(data.session)void refresh();});const {data:{subscription}}=db.auth.onAuthStateChange((_e,s)=>{setSignedIn(!!s);if(s)void refresh();});return ()=>subscription.unsubscribe();},[refresh]);
 async function createKey(){
  setBusy(true);setMessage('');setSecret('');
  try{
   const t=await token();if(!t){setMessage(ar?'سجّل الدخول لإنشاء مفتاح.':'Sign in to create a key.');return;}
   const r=await fetch('/api/merchant/keys',{method:'POST',headers:{Authorization:'Bearer '+t,'Content-Type':'application/json'},body:JSON.stringify({storeName:name,platform})});
   const d=await r.json() as {key?:string;error?:string};
   if(!r.ok||!d.key){setMessage(d.error||(ar?'تعذر إنشاء المفتاح.':'Could not create key.'));return;}
   setSecret(d.key);setKeyInput(d.key);setMessage(ar?'انسخ المفتاح الآن؛ لن يظهر مجدداً.':'Copy this key now. It will not be shown again.');
   await refresh();
  }catch{setMessage(ar?'تعذر الاتصال.':'Could not connect.');}finally{setBusy(false);}
 }
 async function pull(){
  setBusy(true);setMessage('');
  try{
   const t=await token();if(!t){setMessage(ar?'أنشئ مفتاحاً وسجّل الدخول أولاً.':'Sign in and create an API key first.');return;}
   const k=keyInput.trim();
   if(!k){setMessage(ar?'الصق مفتاح fd_live أولاً.':'Paste an fd_live API key first.');return;}
   const r=await fetch('/api/merchant/pull-store',{method:'POST',headers:{Authorization:'Bearer '+k,'Content-Type':'application/json'},body:JSON.stringify({feedUrl})});
   const d=await r.json() as {imported?:number;error?:string};
   setMessage(r.ok?(ar?'تم استيراد '+d.imported+' إعلان.':'Imported '+d.imported+' listings.'):d.error||'Import failed.');
  }catch{setMessage(ar?'تعذر استيراد الرابط.':'Could not import this URL.');}finally{setBusy(false);}
 }
 async function copy(){
  try{await navigator.clipboard.writeText(secret);setMessage(ar?'تم نسخ المفتاح.':'API key copied.');}catch{setMessage(ar?'حدّد المفتاح وانسخه يدوياً.':'Select and copy the key manually.');}
 }
 if(!signedIn)return <main className="merchant-page"><MerchantGrowthPitch/><header className="merchant-heading"><span className="merchant-icon"><Store size={22}/></span><div><p className="eyebrow">{ar?'بوابة التجار':'MERCHANT PORTAL'}</p><h1>{ar?'بوابة المتاجر وFomoOS':'Storefront and FomoOS'}</h1></div></header><section className="account-section" id="merchant-account"><LegalConsent checked={consent} onChange={setConsent}/><CompactSignIn consent={consent}/></section></main>;
 return <main className="merchant-page">
  <MerchantGrowthPitch/>
  <header className="merchant-heading"><span className="merchant-icon"><Store size={22}/></span><div><p className="eyebrow">{ar?'بوابة التجار':'MERCHANT PORTAL'}</p><h1>{ar?'صفِّ المخزون بسوق سريع':'Move clearance stock with a flash market'}</h1></div></header>
  <p className="merchant-capability-note" role="note">{ar?'FomoOS مجاني: مخزون ومبيعات مباشرة وإيصالات ضمان رقمية عبر واتساب.':'FomoOS is free: inventory, live sales, and digital WhatsApp warranty receipts.'}</p>
  <p className="muted">{ar?'اربط متجرك عبر مفتاح محدود الصلاحية، أو استورد ملف JSON/CSV عام. يُقبل حتى ٥٠ منتجاً في الطلب.':'Connect with a scoped key, or import a public JSON/CSV feed. Up to 50 products per request.'}</p>
  <section className="merchant-card" id="merchant-account">
   <h2>{ar?'إنشاء اتصال المتجر':'Create a store connection'}</h2>
   <label>{ar?'اسم المتجر':'Store name'}<input className="field" maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder={ar?'مثال: متجر القاهرة':'Example: Cairo Outlet'}/></label>
   <label>{ar?'المنصة':'Platform'}<select className="field" value={platform} onChange={e=>setPlatform(e.target.value)}>{[['shopify','Shopify'],['woocommerce','WooCommerce'],['salla','Salla'],['zid','Zid'],['expandcart','ExpandCart'],['custom',ar?'نظام مخصص':'Custom POS / ERP']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <button className="primary" disabled={busy||name.trim().length<2} onClick={()=>void createKey()}><KeyRound size={17}/>{ar?'إنشاء مفتاح API':'Create API key'}</button>
   {secret&&<div className="merchant-secret"><code dir="ltr">{secret}</code><button className="pill" onClick={()=>void copy()}><Copy size={16}/>{ar?'نسخ':'Copy'}</button></div>}
   {keys.length>0&&<div><h3>{ar?'المفاتيح':'Keys'}</h3>{keys.map(k=><p key={k.id} className="muted"><code>{k.key_prefix}…</code> · {k.revoked_at?(ar?'ملغى':'Revoked'):(ar?'نشط':'Active')}</p>)}</div>}
  </section>
  <section className="merchant-card">
   <h2>{ar?'استيراد ملف منتجات':'Import a product feed'}</h2><label>{ar?'مفتاح fd_live':'fd_live API key'}<input className="field" type="password" autoComplete="off" value={keyInput} onChange={e=>setKeyInput(e.target.value)} dir="ltr"/></label>
   <label>{ar?'رابط HTTPS عام لملف JSON أو CSV':'Public HTTPS JSON or CSV feed URL'}<input className="field" type="url" placeholder="https://" value={feedUrl} onChange={e=>setFeedUrl(e.target.value)} dir="ltr"/></label>
   <p className="muted">{ar?'تجنّب الروابط الخاصة. الأعمدة المطلوبة: title, category, condition, retail_price, starting_bid, floor_price, duration_minutes, images, city, sku.':'Required feed fields: title, category, condition, retail_price, starting_bid, floor_price, duration_minutes, images, city, sku. Private network URLs are blocked.'}</p>
   <button className="secondary" disabled={busy||!feedUrl} onClick={()=>void pull()}><Upload size={17}/>{ar?'استيراد حتى ٥٠ منتجاً':'Import up to 50 items'}</button>
  </section>
  <section className="merchant-card"><h2>{ar?'واجهة API':'Push API'}</h2><p className="muted">POST /api/merchant/liquidate · Authorization: Bearer fd_live_…</p>
   <pre className="merchant-code">{'{ "title":"iPhone 15 Pro", "category":"phones", "condition":"open_box", "retail_price":40000, "starting_bid":25000, "floor_price":30000, "duration_minutes":5, "images":["https://cdn.example.com/item.jpg"], "city":"Cairo", "sku":"IPH15-OB" }'}</pre>
   {account&&<p className="muted">{ar?'حالة المتجر':'Store status'}: {account.status}</p>}
   <Link className="pill" href="/terms">{ar?'شروط استخدام التجار':'Merchant terms'}</Link>
  </section>
  <section className="merchant-card fomoos-pro-card"><h2><Crown size={20}/> {ar?'باقة FomoOS Pro 👑':'FomoOS Pro 👑'}</h2><strong className="price">299 EGP / 99 SAR {ar?'شهرياً':'/ month'}</strong><p>{ar?'رادار أسعار المنافسين بالذكاء الاصطناعي واستعادة السلات تلقائياً عبر واتساب.':'AI Competitor Price Radar and automated WhatsApp cart recovery.'}</p><p className="muted">{ar?'التفعيل متوقف حتى ربط مصدر أسعار موثوق وواجهة WhatsApp Business الرسمية.':'Activation is pending a trusted price feed and the official WhatsApp Business API connection.'}</p><button type="button" className="secondary" disabled>{ar?'التكاملات غير متصلة':'Integrations not connected'}</button></section>
  {account&&<><MerchantHubOverview merchantId={account.id} storeName={account.store_name}/><MerchantPos merchantId={account.id}/><MerchantSales merchantId={account.id}/><MerchantDailyServices merchantId={account.id} storeName={account.store_name}/><MerchantBoostBudget merchantId={account.id}/><MerchantTradeInCredits/><MerchantGiveawayManager/></>}
  {message&&<p role="status" className="panel">{message}</p>}
  <button type="button" className="pill" onClick={()=>void refresh()}><RefreshCw size={15}/>{ar?'تحديث الحالة':'Refresh status'}</button>
 </main>;
}
