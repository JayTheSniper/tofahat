'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { UserRound } from 'lucide-react';
import { getSupabase } from '@/lib/supabase';
import { useLocale } from './site';
type Review={id:string;rating:number;title:string;body:string;media_urls?:string[];is_verified_qr_purchase?:boolean};
type Reputation={id:string;handle?:string;name:string;city:string;avatar_url:string|null;reviewers:number;rating:number|null;community_verified:boolean;reviews:Review[]};
type Post={id:string;title:string;image_url:string;video_url:string|null;created_at:string};
export function PublicProfile({id,byHandle=false}:{id:string;byHandle?:boolean}){
 const ar=useLocale()==='ar';
 const [profile,setProfile]=useState<Reputation|null>(null),[posts,setPosts]=useState<Post[]>([]);
 const [tab,setTab]=useState<'posts'|'reviews'>('posts'),[loaded,setLoaded]=useState(false);
 useEffect(()=>{const db=getSupabase();if(!db){queueMicrotask(()=>setLoaded(true));return;}
  let active=true;
  async function load(){
   const rep=await (byHandle?db!.rpc('market_reputation_by_handle_v1',{p_handle:id}):db!.rpc('market_reputation_v1',{p_id:id}));
   const reputation=(rep.data||null) as Reputation|null;
   const content=reputation?.id?await db!.from('listings').select('id,title,image_url,video_url,created_at').eq('owner_id',reputation.id).eq('status','active').eq('is_sample',false).order('created_at',{ascending:false}).limit(60):null;
   if(active){setProfile(reputation);setPosts((content?.data||[]) as Post[]);setLoaded(true);}
  }
  void load();return ()=>{active=false;};},[id,byHandle]);
 if(!loaded)return <p role="status">{ar?'جار التحميل…':'Loading…'}</p>;
 if(!profile)return <p>{ar?'الملف غير متاح.':'Profile unavailable.'}</p>;
 const db=getSupabase();
 function mediaUrl(path:string){return db?.storage.from('review-media').getPublicUrl(path).data.publicUrl||path;}
 return <section className="public-profile">
  <header className="public-profile-header">
   {profile.avatar_url?<Image className="profile-avatar public-profile-avatar" src={profile.avatar_url} alt={ar?'صورة '+profile.name:'Photo of '+profile.name} width={92} height={92} unoptimized/>:<span className="profile-avatar-empty public-profile-avatar"><UserRound size={38}/></span>}
   <div className="public-profile-summary">
    <h1 dir="auto">{profile.name}</h1>{profile.handle&&<p className="muted" dir="ltr">@{profile.handle}</p>}<p className="muted">{profile.city||''}</p>
    <p className="profile-rating"><strong>★ {profile.rating??'—'}</strong> <span>{ar?'من تسليمات موثقة':'from verified handovers'}</span></p>
    {profile.community_verified&&<strong className="community-badge">✓ {ar?'موثوق بتقييمات العملاء':'Trusted by buyers'}</strong>}
   </div>
   <div className="public-profile-numbers"><div><strong>{posts.length}</strong><span>{ar?'منشورات':'Posts'}</span></div><div><strong>{profile.reviewers}</strong><span>{ar?'تقييمات موثقة':'Verified reviews'}</span></div></div>
  </header>
  <div className="profile-content-tabs" role="tablist">
   <button role="tab" aria-selected={tab==='posts'} className={tab==='posts'?'selected':''} onClick={()=>setTab('posts')}>{ar?'الفيديوهات والمنتجات':'Videos & listings'}</button>
   <button role="tab" aria-selected={tab==='reviews'} className={tab==='reviews'?'selected':''} onClick={()=>setTab('reviews')}>{ar?'التقييمات':'Reviews'} · ★ {profile.rating??'—'}</button>
  </div>
  {tab==='posts'&&<div className="profile-post-grid">{posts.map(post=><Link className="profile-post" href={'/listing/'+post.id} key={post.id}>
   {post.video_url?<video src={post.video_url} poster={post.image_url||undefined} muted playsInline preload="metadata" aria-label={post.title}/>:<Image src={post.image_url} alt={post.title} width={420} height={560} unoptimized/>}
   <span className="profile-post-title">{post.title}</span>
  </Link>)}
   {!posts.length&&<p className="panel">{ar?'لا توجد منشورات منتجات حالياً.':'No product posts yet.'}</p>}
  </div>}
  {tab==='reviews'&&<div className="profile-reviews">{profile.reviews.map(review=><article className="profile-review" key={review.id}>
   <p className="profile-review-stars" aria-label={review.rating+' / 5'}>{'★'.repeat(review.rating)}{'☆'.repeat(5-review.rating)}</p>
   <h2 dir="auto">{review.title}</h2><p dir="auto">{review.body}</p>
   {review.is_verified_qr_purchase&&<small className="muted">{ar?'تسليم موثق عبر QR':'Verified QR handover'}</small>}
   {!!review.media_urls?.length&&<div className="review-media-grid">{review.media_urls.map((path,i)=>{
    const url=mediaUrl(path),video=/\.(mp4|mov|webm)(\?|$)/i.test(path);
    return video?<video key={path} src={url} controls playsInline preload="metadata"/>:<Image key={path} src={url} alt={(ar?'وسيط تقييم ':'Review media ')+(i+1)} width={480} height={360} unoptimized/>;
   })}</div>}
  </article>)}
   {!profile.reviews.length&&<p className="panel">{ar?'لا توجد تقييمات منشورة بعد.':'No published reviews yet.'}</p>}
  </div>}
 </section>;
}
