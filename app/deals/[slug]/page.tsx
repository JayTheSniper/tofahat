import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { cacheLife } from 'next/cache';
import { serviceSupabase } from '@/lib/supabase-request';
import { ShareButton } from '@/components/share-button';
export const instant=false;
type Item={id:string;seo_slug:string;title:string;model:string;brand:string;condition:string;city:string;description:string;image_url:string;price_piasters:number;market_category:string;status:string;is_sample:boolean;seller_type:string;certified_at:string|null;updated_at:string|null};
async function getItem(slug:string):Promise<Item|null>{
 'use cache';
 cacheLife('minutes');
 const db=serviceSupabase();if(!db)return null;
 const {data}=await db.from('listings').select('id,seo_slug,title,model,brand,condition,city,description,image_url,price_piasters,market_category,status,is_sample,seller_type,certified_at,updated_at').eq('seo_slug',slug).eq('status','active').eq('is_sample',false).or('certified_at.not.is.null,seller_type.eq.merchant').maybeSingle();
 return data as Item|null;
}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
 const {slug}=await params,item=await getItem(slug);if(!item)return {title:'Deal unavailable | FomoDeal',robots:{index:false,follow:false}};
 const title=item.title+' · FomoDeal';
 const description=(item.description||item.title+' in '+item.city+' · FomoDeal').slice(0,155);
 return {title,description,alternates:{canonical:'/deals/'+encodeURIComponent(slug)},openGraph:{title,description,images:item.image_url?[{url:item.image_url,alt:item.title}]:[],type:'website'},twitter:{card:'summary_large_image',title,description,images:item.image_url?[item.image_url]:[]}};
}
export default async function DealPage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params,item=await getItem(slug);if(!item)notFound();
 const price=item.price_piasters/100,url='https://fomodeal.com/deals/'+encodeURIComponent(slug);
 const jsonld={'@context':'https://schema.org','@type':'Product',name:item.title,brand:item.brand||undefined,category:item.market_category,description:item.description||item.title,image:item.image_url?[item.image_url]:undefined,offers:{'@type':'Offer',url,priceCurrency:'EGP',price,availability:'https://schema.org/InStock',itemCondition:item.condition==='new'?'https://schema.org/NewCondition':'https://schema.org/UsedCondition'}};
 return <main className="deal-seo-page">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(jsonld).replace(/</g,'\\u003c')}}/>
  <Link className="pill" href="/market">← Browse FomoDeal</Link>
  {item.image_url&&<Image className="deal-seo-image" src={item.image_url} alt={item.title} width={1000} height={700} unoptimized priority/>}
  <p className="eyebrow">{item.market_category} · {item.city}</p><h1>{item.title}</h1>
  <p className="deal-seo-price">{new Intl.NumberFormat('en-EG').format(price)} EGP</p>
  <p>{item.description||item.title}</p>
  <p>{item.certified_at?'Certified listing':'Seller listing · inspection status shown by seller'}</p>
  <div className="actions"><Link className="primary" href={'/listing/'+item.id}>View listing and auction</Link><ShareButton path={'/deals/'+item.seo_slug} title={item.title}/></div>
 </main>;
}
