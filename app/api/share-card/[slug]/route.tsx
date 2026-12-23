import { ImageResponse } from 'next/og';
import { serviceSupabase } from '@/lib/supabase-request';
export async function GET(_request:Request,{params}:{params:Promise<{slug:string}>}){
 const {slug}=await params,db=serviceSupabase();
 const {data}=db?await db.from('listings').select('title,city,price_piasters,market_category,status,is_sample').eq('seo_slug',slug).eq('status','active').eq('is_sample',false).maybeSingle():{data:null};
 if(!data)return new Response('Not found',{status:404});
 const title=String(data.title||'Deal'),city=String(data.city||''),category=String(data.market_category||'Deal');
 const price=Number(data.price_piasters||0);
 return new ImageResponse(<div style={{width:'100%',height:'100%',display:'flex',flexDirection:'column',justifyContent:'space-between',padding:76,background:'linear-gradient(150deg,#06120b,#10281b 55%,#00a84f)',color:'white',fontFamily:'Arial'}}>
  <div style={{display:'flex',fontSize:36,fontWeight:700,letterSpacing:3}}>FOMODEAL · فوموديل</div>
  <div style={{display:'flex',flexDirection:'column',gap:36}}>
   <div style={{fontSize:31,color:'#b9f4ce'}}>{category.toUpperCase()} · {city}</div>
   <div style={{fontSize:76,fontWeight:800,lineHeight:1.12}}>{title}</div>
   <div style={{display:'flex',fontSize:55,fontWeight:700}}>{new Intl.NumberFormat('en-EG').format(price/100)} EGP</div>
   <div style={{display:'flex',fontSize:30,color:'#ddf8e5'}}>Live auctions and clearance · fomodeal.com</div>
  </div>
  <div style={{display:'flex',fontSize:27,color:'#d1f3dc'}}>See the live deal · Scan or tap the shared link</div>
 </div>,{width:1080,height:1920});
}
