'use client';
import { useCallback, useEffect, useState } from 'react';
import { useLocale } from './site';
import { getSupabase } from '@/lib/supabase';
import { commerceEnabled } from '@/lib/features';
import { money, words } from '@/lib/market';
import Link from 'next/link';
import { FomoShieldBadge } from './fomo-shield-badge';
type Counter={offer_id:string;amount_piasters:number;status:string};
type Offer={id:string;buyer_id:string;amount_piasters:number;status:string;listing_id:string};
type BuyerRequest={id:string;buyer_id:string;title:string;category:string;city:string;max_price_piasters:number;currency:string;expires_at:string;created_at:string};
type RequestOffer={id:string;request_id:string;seller_id:string;listing_id:string;video_url:string;video_duration_seconds:number|null;message:string;status:string;expires_at:string;order_id:string|null};
type SellerListing={id:string;title:string;price_piasters:number;currency:'EGP'|'SAR';video_url:string|null};
function requestMoney(amount:number,currency:string,locale:string){return new Intl.NumberFormat(locale==='ar'?'ar-EG':'en-US',{style:'currency',currency,maximumFractionDigits:2}).format(amount/100);}
function videoDuration(url:string){
 return new Promise<number>((resolve,reject)=>{
  const video=document.createElement('video'),timer=window.setTimeout(()=>{video.removeAttribute('src');video.load();reject(new Error('Video metadata unavailable'));},8000);
  video.preload='metadata';video.onloadedmetadata=()=>{window.clearTimeout(timer);const duration=video.duration;video.removeAttribute('src');video.load();if(Number.isFinite(duration)&&duration>0)resolve(duration);else reject(new Error('Invalid video duration'));};
  video.onerror=()=>{window.clearTimeout(timer);reject(new Error('Video metadata unavailable'));};video.src=url;
 });
}
export function OffersPanel() {
  const locale=useLocale(),w=words[locale];
  const [rows,setRows]=useState<Offer[]>([]),[user,setUser]=useState(''),[message,setMessage]=useState('');
  const [counters,setCounters]=useState<Record<string,Counter>>({});
  const [amounts,setAmounts]=useState<Record<string,string>>({});
  const [tab,setTab]=useState<'offers'|'requests'>('requests');
  const [requests,setRequests]=useState<BuyerRequest[]>([]),[requestOffers,setRequestOffers]=useState<RequestOffer[]>([]);
  const [sellerListings,setSellerListings]=useState<SellerListing[]>([]),[selectedListing,setSelectedListing]=useState<Record<string,string>>({});
  const [requestTitle,setRequestTitle]=useState(''),[requestCity,setRequestCity]=useState(''),[requestBudget,setRequestBudget]=useState('');
  const [requestCategory,setRequestCategory]=useState('phones'),[requestCurrency,setRequestCurrency]=useState<'EGP'|'SAR'>('EGP');
  const [requestBusy,setRequestBusy]=useState(false);
  const ar=locale==='ar';
  const loadRequests=useCallback(async()=>{
    const db=getSupabase();if(!db){setMessage(w.unavailable);return;}
    const {data:{user:current}}=await db.auth.getUser();
    setUser(current?.id||'');
    const list=await db.from('buyer_requests').select('id,buyer_id,title,category,city,max_price_piasters,currency,expires_at,created_at')
      .eq('status','open').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(50);
    if(list.error){setMessage(w.error);return;}
    const items=(list.data||[]) as BuyerRequest[];setRequests(items);
    if(!items.length){setRequestOffers([]);return;}
    const ids=items.map(item=>item.id);
    const [offers,listings]=await Promise.all([
      db.from('buyer_request_offers').select('id,request_id,seller_id,listing_id,video_url,video_duration_seconds,message,status,expires_at,order_id').in('request_id',ids),
      current?db.from('listings').select('id,title,price_piasters,currency,video_url').eq('owner_id',current.id).eq('status','active').eq('is_sample',false).not('video_url','is',null).limit(50):Promise.resolve({data:[],error:null})
    ]);
    if(!offers.error)setRequestOffers((offers.data||[]) as RequestOffer[]);
    if(!listings.error)setSellerListings((listings.data||[]) as SellerListing[]);
  },[w]);
  useEffect(()=>{queueMicrotask(()=>void loadRequests());},[loadRequests]);
  async function load() {
    const db=getSupabase(); if(!db){setMessage(w.unavailable);return;}
    const {data:{user}}=await db.auth.getUser();
    if(!user){setMessage(w.signInRequired);return;}
    const result=await db.from('offers').select('id,buyer_id,amount_piasters,status,listing_id').order('created_at',{ascending:false}).limit(50);
    if(result.error){setMessage(w.error);return;}
    const offers=result.data as Offer[];
    const cs=commerceEnabled && offers.length ? await db.from('offer_counters').select('offer_id,amount_piasters,status').in('offer_id',offers.map(o=>o.id)) : {data:[]};
    setCounters(Object.fromEntries((cs.data as Counter[] ?? []).map(c=>[c.offer_id,c])));
    setUser(user.id);setRows(offers);setMessage('');
  }
  async function respond(row:Offer,decision:'accepted'|'rejected'|'withdrawn') {
    const db=getSupabase(); if(!db)return;
    const r=decision==='withdrawn'?await db.rpc('withdraw_offer',{p_offer_id:row.id}):
      await db.rpc('respond_to_offer',{p_offer_id:row.id,p_decision:decision});
    if(r.error){setMessage(w.error);return;}
    await load();
  }
  async function counter(row:Offer) {
    const db=getSupabase(), amount=Number(amounts[row.id]);
    if(!db || !Number.isFinite(amount) || amount<=0 || amount>1000000000){setMessage(w.invalid);return;}
    const r=await db.rpc('send_counter_v4',{p_offer_id:row.id,p_amount_piasters:Math.round(amount*100)});
    if(r.error){setMessage(w.error);return;} await load();
  }
  async function answerCounter(row:Offer,accept:boolean) {
    const db=getSupabase(), c=counters[row.id]; if(!db||!c)return;
    const r=await db.rpc('respond_counter_v4',{p_offer_id:row.id,p_accept:accept,p_expected_amount:c.amount_piasters});
    if(r.error){setMessage(w.error);return;} await load();
  }
  async function createRequest(){
    const db=getSupabase(),budget=Number(requestBudget);
    if(!db||requestTitle.trim().length<3||requestCity.trim().length<2||!Number.isFinite(budget)||budget<1||budget>1000000000){setMessage(ar?'أدخل منتجاً ومدينة وميزانية صحيحة.':'Enter a product, city, and valid budget.');return;}
    const {data:{session}}=await db.auth.getSession();if(!session){setMessage(w.signInRequired);return;}
    setRequestBusy(true);setMessage('');
    const result=await db.rpc('create_buyer_request_v1',{p_title:requestTitle.trim(),p_category:requestCategory,p_city:requestCity.trim(),p_max_price_piasters:Math.round(budget*100),p_currency:requestCurrency});
    if(result.error)setMessage(ar?'تعذر نشر الطلب. راجع البيانات وحاول مجدداً.':'Could not publish the request. Review the details and try again.');
    else{setRequestTitle('');setRequestCity('');setRequestBudget('');setMessage(ar?'نُشر طلبك؛ ستنتهي عروض البائعين بعد خمس دقائق.':'Request posted. Seller offers expire after five minutes.');await loadRequests();}
    setRequestBusy(false);
  }
  async function sendRequestOffer(requestId:string){
    const db=getSupabase(),listingId=selectedListing[requestId];
    if(!db||!listingId){setMessage(ar?'اختر إعلاناً يحتوي فيديو للمنتج.':'Choose a listing with a product video.');return;}
    setRequestBusy(true);setMessage('');
    try{
     const listing=sellerListings.find(item=>item.id===listingId);if(!listing?.video_url)throw new Error('Video required');
     const duration=await videoDuration(listing.video_url);
     if(duration>15)throw new Error('Video is longer than 15 seconds');
     const result=await db.rpc('offer_buyer_request_video_v1',{p_request:requestId,p_listing:listingId,p_message:'',p_video_duration_seconds:Math.ceil(duration)});
     if(result.error)setMessage(ar?'تعذر إرسال العرض؛ تحقق من المدة والسعر والوقت.':'Could not send the offer. Check its duration, price, and remaining time.');
     else setMessage(ar?'أُرسل عرض الفيديو؛ مدته حتى ١٥ ثانية وينتهي بعد ٥ دقائق.':'Video offer sent; it is capped at 15 seconds and expires after 5 minutes.');
    }catch(error){setMessage(error instanceof Error&&error.message==='Video is longer than 15 seconds'?(ar?'مدة الفيديو أكثر من ١٥ ثانية. اختر فيديو أقصر.':'This video is over 15 seconds. Choose a shorter listing video.'):(ar?'تعذر قراءة مدة الفيديو؛ تأكد من توفر الفيديو وحاول مجدداً.':'Could not read video duration. Check that the video is reachable and try again.'));}
    await loadRequests();setRequestBusy(false);
  }
  async function acceptRequestOffer(offerId:string){
    const db=getSupabase();if(!db)return;
    setRequestBusy(true);setMessage('');
    const result=await db.rpc('accept_buyer_request_offer_v1',{p_offer:offerId});
    if(result.error)setMessage(ar?'انتهى العرض أو لم يعد المنتج متاحاً.':'The offer expired or the listing is no longer available.');
    else setMessage(ar?'أُنشئ الطلب. أكمل الدفع من المحفظة.':'Order created. Continue to payment from your wallet.');
    await loadRequests();setRequestBusy(false);
  }
  return <main><h1 className="text-3xl font-black mt-6">{locale==='ar'?'العروض':'Offers'}</h1>
    <div className="fomo-offer-trust"><FomoShieldBadge ar={ar}/><p className="muted">{ar?'في طلبات inDrive، يبدأ تفويض مزوّد الدفع بعد قبول العرض؛ لا يوجد عربون للمشاركة.':'For inDrive requests, provider authorization starts after an offer is accepted; there is no entry deposit.'}</p></div>
    <div className="market-tabs" role="tablist" aria-label={ar?'العروض والطلبات':'Offers and requests'}>
      <button role="tab" aria-selected={tab==='requests'} className={'pill '+(tab==='requests'?'selected':'')} onClick={()=>setTab('requests')}>{ar?'اطلبها وأنت مكانك':'Buyer requests'}</button>
      <button role="tab" aria-selected={tab==='offers'} className={'pill '+(tab==='offers'?'selected':'')} onClick={()=>setTab('offers')}>{ar?'العروض':'Offers'}</button>
    </div>
    {tab==='requests'&&<section className="panel buyer-requests">
      <h2>{ar?'اطلبها وأنت مكانك':'Request an item'}</h2><p className="muted">{ar?'طلبك مفتوح ٥ دقائق. يرسل البائع عرض فيديو يصل إلى ١٥ ثانية وسعره صالح ٥ دقائق.':'Your request stays open for 5 minutes. Sellers can send a video of up to 15 seconds with a five-minute offer.'}</p>
      <div className="buyer-request-compose">
        <label>{ar?'ما الذي تبحث عنه؟':'What are you looking for?'}<input className="field" maxLength={120} value={requestTitle} onChange={e=>setRequestTitle(e.target.value)}/></label>
        <label>{ar?'المدينة':'City'}<input className="field" maxLength={80} value={requestCity} onChange={e=>setRequestCity(e.target.value)}/></label>
        <label>{ar?'الفئة':'Category'}<select className="field" value={requestCategory} onChange={e=>setRequestCategory(e.target.value)}>{[['phones',ar?'هواتف':'Phones'],['accessories',ar?'إكسسوارات':'Accessories'],['computers',ar?'كمبيوتر وأجهزة لوحية':'Computers & tablets'],['audio',ar?'صوتيات':'Audio'],['gaming',ar?'ألعاب':'Gaming'],['electronics',ar?'إلكترونيات':'Electronics']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <label>{ar?'أقصى ميزانية':'Maximum budget'}<div className="budget-currency"><input className="field" type="number" min="1" value={requestBudget} onChange={e=>setRequestBudget(e.target.value)}/><select className="field" value={requestCurrency} onChange={e=>setRequestCurrency(e.target.value as 'EGP'|'SAR')}><option>EGP</option><option>SAR</option></select></div></label>
        <button className="primary" disabled={requestBusy} onClick={()=>void createRequest()}>{ar?'انشر الطلب':'Post request'}</button>
      </div>
      {message&&<p role="status">{message}</p>}
      {!requests.length&&<p className="muted">{ar?'لا توجد طلبات مفتوحة حالياً.':'No open requests right now.'}</p>}
      {requests.map(request=>{
        const own=request.buyer_id===user;
        const activeOffers=requestOffers.filter(offer=>offer.request_id===request.id&&offer.status==='pending'&&Date.parse(offer.expires_at)>Date.now());
        return <article className="buyer-request-card" key={request.id}>
          <div><h3>{request.title}</h3><p className="muted">{request.city} · {requestMoney(request.max_price_piasters,request.currency,locale)} · {ar?'ينتهي':'Ends'} {new Date(request.expires_at).toLocaleString(locale==='ar'?'ar-EG':'en-EG')}</p></div>
          {own&&activeOffers.map(offer=><div className="buyer-video-offer" key={offer.id}>
            <video src={offer.video_url} controls playsInline preload="metadata" aria-label={ar?'عرض البائع بالفيديو':'Seller video offer'}/>
            <p className="muted">{ar?'ينتهي العرض':'Offer expires'} · {new Date(offer.expires_at).toLocaleTimeString(locale==='ar'?'ar-EG':'en-EG')}</p>
            <button className="primary" disabled={requestBusy} onClick={()=>void acceptRequestOffer(offer.id)}>{ar?'اقبل وأنشئ الطلب':'Accept and create order'}</button>
            <Link className="secondary" href="/wallet">{ar?'تفويض الدفع والتسليم في المحفظة':'Authorize payment and track delivery in Wallet'}</Link>
          </div>)}
          {!own&&user&&sellerListings.length>0&&<div className="actions">
            <select className="field" aria-label={ar?'اختيار إعلان فيديو':'Choose a video listing'} value={selectedListing[request.id]||''} onChange={e=>setSelectedListing({...selectedListing,[request.id]:e.target.value})}>
              <option value="">{ar?'اختر إعلان فيديو':'Choose a video listing'}</option>
              {sellerListings.filter(listing=>listing.currency===request.currency&&listing.price_piasters<=request.max_price_piasters).map(listing=><option key={listing.id} value={listing.id}>{listing.title} · {requestMoney(listing.price_piasters,listing.currency,locale)}</option>)}
            </select>
            <button className="secondary" disabled={requestBusy||!selectedListing[request.id]} onClick={()=>void sendRequestOffer(request.id)}>{ar?'أرسل عرض فيديو · ٥ دقائق':'Send video offer · 5 min'}</button>
          </div>}
        </article>;
      })}
      <button className="secondary" disabled={requestBusy} onClick={()=>void loadRequests()}>{ar?'تحديث الطلبات':'Refresh requests'}</button>
    </section>}
    {tab==='offers'&&<section className="panel"><button className="primary" onClick={()=>void load()}>{locale==='ar'?'تحميل العروض':'Load offers'}</button>
    {message&&<p role="status">{message}</p>}
    {rows.map(r=><article className="panel" key={r.id}><p>{money(r.amount_piasters,locale)} · {r.status}</p>
      {commerceEnabled && counters[r.id]?.status==='pending' && r.status==='pending' && <div className="panel">
        <p>{locale==='ar'?'العرض المقابل':'Counter offer'} · {money(counters[r.id].amount_piasters,locale)}</p>
        {r.buyer_id===user && <div className="actions">
          <button className="primary" onClick={()=>void answerCounter(r,true)}>{locale==='ar'?'اقبل العرض دلوقتي ⚡':'Accept offer'}</button>
          <button className="secondary" onClick={()=>void answerCounter(r,false)}>{locale==='ar'?'رفض':'Decline'}</button>
        </div>}
      </div>}
      {commerceEnabled && r.status==='pending' && r.buyer_id!==user && <div className="actions">
        <input className="field" type="number" min="1" placeholder={w.amount} value={amounts[r.id]||''}
          onChange={e=>setAmounts({...amounts,[r.id]:e.target.value})} />
        <button className="secondary" onClick={()=>void counter(r)}>{locale==='ar'?'إرسال عرض مقابل':'Send counter offer'}</button>
      </div>}
      {commerceEnabled && r.status==='pending' && <div className="actions">{r.buyer_id===user ?
        <button className="secondary" onClick={()=>void respond(r,'withdrawn')}>{locale==='ar'?'سحب العرض':'Withdraw'}</button> :
        <><button className="primary" onClick={()=>void respond(r,'accepted')}>{locale==='ar'?'اقبل العرض دلوقتي ⚡':'Accept offer'}</button>
        <button className="secondary" onClick={()=>void respond(r,'rejected')}>{locale==='ar'?'رفض':'Reject'}</button></>}
      </div>}
    </article>)}</section>}
  </main>;
}
