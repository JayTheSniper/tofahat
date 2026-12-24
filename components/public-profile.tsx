'use client';
import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { UserRound } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
import { FomoBoost, LaunchResultNotice } from './fomo-boost';
import { ShareButton } from './share-button';
import { ReelAction } from './reel-action';
type ReviewReply={id:string;body:string;created_at:string};
type Review={id:string;rating:number;title:string;body:string;media_urls?:string[];is_verified_qr_purchase?:boolean;replies?:ReviewReply[]};
type Reputation={id:string;handle?:string;name:string;city:string;avatar_url:string|null;reviewers:number;rating:number|null;community_verified:boolean;completed_deals?:number;partner_rank?:string;reviews:Review[]};
type Post={id:string;title:string;image_url:string;video_url:string|null;created_at:string};
export function PublicProfile({id,byHandle=false}:{id:string;byHandle?:boolean}){
 const ar=useLocale()==='ar';
 const [profile,setProfile]=useState<Reputation|null>(null),[posts,setPosts]=useState<Post[]>([]);
 const [tab,setTab]=useState<'posts'|'reviews'>('posts'),[loaded,setLoaded]=useState(false);
 const [paidVerified,setPaidVerified]=useState(false);
 const [viewerId,setViewerId]=useState(''),[replyDrafts,setReplyDrafts]=useState<Record<string,string>>({}),[replyBusy,setReplyBusy]=useState(false),[message,setMessage]=useState('');
 const load=useCallback(async()=>{const db=getSupabase();if(!db){setLoaded(true);return;}
   const {data:{user}}=await db.auth.getUser();setViewerId(user?.id||'');
   const rep=await (byHandle?db.rpc('market_reputation_by_handle_v1',{p_handle:id}):db.rpc('market_reputation_v1',{p_id:id}));
   const reputation=(rep.data||null) as Reputation|null;
   const content=reputation?.id?await db.from('listings').select('id,title,image_url,video_url,created_at').eq('owner_id',reputation.id).eq('status','active').eq('is_sample',false).order('created_at',{ascending:false}).limit(60):null;
   if(reputation?.id){try{const r=await fetch('/api/monetization/status?userId='+encodeURIComponent(reputation.id));const result=await r.json() as {verified:boolean};setPaidVerified(result.verified===true);}catch{setPaidVerified(false);}}
   setProfile(reputation);setPosts((content?.data||[]) as Post[]);setLoaded(true);
 },[id,byHandle]);
 useEffect(()=>{let active=true;queueMicrotask(()=>void load().catch(()=>{if(active)setLoaded(true);}));return()=>{active=false;};},[load]);
 if(!loaded)return <p role="status">{ar?'جار التحميل…':'Loading…'}</p>;
 if(!profile)return <section className="panel wallet-instant-access"><div><p className="eyebrow">{ar?'وصول سريع':'INSTANT ACCESS'}</p><h1>{ar?'أهلاً بك في فوموديل':'Welcome to FomoDeal'}</h1><p className="muted">{ar?'هذا الملف غير متاح حالياً. يمكنك متابعة الطلبات أو بدء استخدام خدمات فوموديل.':'This profile is not available right now. You can track orders or get started with FomoDeal.'}</p></div><div className="wallet-access-actions"><Link className="primary" href="/merchants">{ar?'فعّل حساب متجرك · FomoOS 🏪':'Start your store · FomoOS 🏪'}</Link><Link className="secondary" href="/partner">{ar?'أنشئ بطاقة شريك لمدة ١٢ شهراً 🤝':'Create a 12-month partner card 🤝'}</Link><Link className="secondary" href="/wallet">{ar?'تابع طلباتك ورموز الاستلام':'Track orders and delivery codes'}</Link></div></section>;
 const db=getSupabase();
 function mediaUrl(path:string){return db?.storage.from('review-media').getPublicUrl(path).data.publicUrl||path;}
 async function reply(reviewId:string){
  if(!db)return;const body=(replyDrafts[reviewId]||'').trim();if(!body||body.length>2000){setMessage(ar?'اكتب رداً من ١ إلى ٢٠٠٠ حرف.':'Enter a reply between 1 and 2,000 characters.');return;}
  const {data:{session}}=await db.auth.getSession();if(!session){setMessage(ar?'سجّل الدخول للرد.':'Sign in to reply.');return;}
  setReplyBusy(true);setMessage('');try{const response=await fetch('/api/reviews/reply',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({reviewId,body})});
   const data=await response.json() as {error?:string};if(!response.ok){setMessage(data.error|| (ar?'تعذر نشر الرد.':'Could not post the reply.'));return;}
   setReplyDrafts(current=>({...current,[reviewId]:''}));await load();
  }catch{setMessage(ar?'تعذر الاتصال.':'Could not connect.');}finally{setReplyBusy(false);}
 }
 return <section className="public-profile">
  <header className="public-profile-header">
   {profile.avatar_url?<Image className="profile-avatar public-profile-avatar" src={profile.avatar_url} alt={ar?'صورة '+profile.name:'Photo of '+profile.name} width={92} height={92} unoptimized/>:<span className="profile-avatar-empty public-profile-avatar"><UserRound size={38}/></span>}
   <div className="public-profile-summary">
    <h1 dir="auto">{profile.name}</h1>{profile.handle&&<p className="muted" dir="ltr">@{profile.handle}</p>}<p className="muted">{profile.city||''}</p>
    <p className="profile-rating"><strong>★ {profile.rating??'—'}</strong> <span>{ar?'من تسليمات موثقة':'from verified handovers'}</span></p>
    {paidVerified&&<strong className="fomo-verified-badge">✓ FomoDeal Verified</strong>}
    {profile.community_verified&&<strong className="community-badge">✓ {ar?'موثوق بتقييمات العملاء':'Trusted by buyers'}</strong>}
   </div>
   <div className="public-profile-numbers"><div><strong>{profile.completed_deals??posts.length}</strong><span>{ar?'صفقات مكتملة':'Completed deals'}</span></div><div><strong>{profile.reviewers}</strong><span>{ar?'تقييمات موثقة':'Verified reviews'}</span></div>
    {!!profile.partner_rank&&<div><strong>{profile.partner_rank}</strong><span>{ar?'مستوى الشريك':'Partner rank'}</span></div>}</div>
  </header>
  {viewerId===profile.id&&<><LaunchResultNotice userId={profile.id}/>
   <ShareButton path={'/profile/'+profile.id} title={profile.name} shareText={ar?'شاهد متجري على فوموديل ⚡':'Visit my FomoDeal store ⚡'}/><FomoBoost listings={posts}/></>}
  <div className="profile-content-tabs" role="tablist">
   <button role="tab" aria-selected={tab==='posts'} className={tab==='posts'?'selected':''} onClick={()=>setTab('posts')}>{ar?'الفيديوهات والمنتجات':'Videos & listings'}</button>
   <button role="tab" aria-selected={tab==='reviews'} className={tab==='reviews'?'selected':''} onClick={()=>setTab('reviews')}>{ar?'التقييمات':'Reviews'} · ★ {profile.rating??'—'}</button>
  </div>
  {tab==='posts'&&<div className="profile-post-grid">{posts.map(post=><article className="profile-post-entry" key={post.id}><Link className="profile-post" href={'/listing/'+post.id} key={post.id}>
   {post.video_url?<video src={post.video_url} poster={post.image_url||undefined} muted playsInline preload="metadata" aria-label={post.title}/>:<Image src={post.image_url} alt={post.title} width={420} height={560} unoptimized/>}
   <span className="profile-post-title">{post.title}</span>
  </Link>{viewerId===profile.id&&!post.video_url&&<ReelAction listingId={post.id} imageUrl={post.image_url} onComplete={load}/>}</article>)}
   {!posts.length&&<p className="panel">{ar?'لا توجد منشورات منتجات حالياً.':'No product posts yet.'}</p>}
  </div>}
  {tab==='reviews'&&<div className="profile-reviews">{profile.reviews.map(review=><article className="profile-review" key={review.id}>
   <p className="profile-review-stars" aria-label={review.rating+' / 5'}>{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)}</p>
   <h2 dir="auto">{review.title}</h2><p dir="auto">{review.body}</p>
   {review.is_verified_qr_purchase&&<small className="muted">{ar?'تسليم موثق عبر QR':'Verified QR handover'}</small>}
   {!!review.replies?.length&&<div className="review-thread" aria-label={ar?'ردود على التقييم':'Review replies'}>{review.replies.map(reply=><div className="review-thread-reply" key={reply.id}><strong>{ar?'رد البائع':'Seller reply'}</strong><p dir="auto">{reply.body}</p></div>)}</div>}
   {viewerId===profile.id&&<div className="review-reply-form"><label>{ar?'ردّ على هذا التقييم':'Reply to this review'}<textarea className="field" maxLength={2000} value={replyDrafts[review.id]||''} onChange={e=>setReplyDrafts({...replyDrafts,[review.id]:e.target.value})}/></label>
    <button className="secondary" disabled={replyBusy||!(replyDrafts[review.id]||'').trim()} onClick={()=>void reply(review.id)}>{ar?'نشر الرد':'Post reply'}</button></div>}
   {!!review.media_urls?.length&&<div className="review-media-grid">{review.media_urls.map((path,i)=>{
    const url=mediaUrl(path),video=/\.(mp4|mov|webm)(\?|$)/i.test(path);
    return video?<video key={path} src={url} controls playsInline preload="metadata"/>:<Image key={path} src={url} alt={(ar?'وسيط تقييم ':'Review media ')+(i+1)} width={480} height={360} unoptimized/>;
   })}</div>}
  </article>)}
   {!profile.reviews.length&&<p className="panel">{ar?'لا توجد تقييمات منشورة بعد.':'No published reviews yet.'}</p>}
  </div>}
  {message&&<p className="panel" role="status">{message}</p>}
 </section>;
}
