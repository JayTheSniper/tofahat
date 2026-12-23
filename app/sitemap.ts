import type { MetadataRoute } from 'next';
import { serviceSupabase } from '@/lib/supabase-request';
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const base='https://fomodeal.com',now=new Date();
 const staticRoutes=['','/market','/auctions','/offers','/exchange','/partner','/partners','/sell','/join','/form','/download','/delete-account','/merchants','/terms','/privacy','/refund-policy'];
 const routes:MetadataRoute.Sitemap=staticRoutes.map(path=>({url:base+path,lastModified:now,changeFrequency:path===''?'hourly':'daily',priority:path===''?1:0.65}));
 const db=serviceSupabase();if(!db)return routes;
 const {data}=await db.from('listings').select('seo_slug,updated_at').eq('status','active').eq('is_sample',false).or('certified_at.not.is.null,seller_type.eq.merchant').not('seo_slug','is',null).limit(5000);
 for(const item of (data||[]) as {seo_slug:string;updated_at:string|null}[])routes.push({url:base+'/deals/'+encodeURIComponent(item.seo_slug),lastModified:item.updated_at?new Date(item.updated_at):now,changeFrequency:'daily',priority:0.75});
 return routes;
}
