import { feedRows, fetchPublicFeed, merchantForRequest, publishMerchantItem } from '@/lib/merchant-api';
export const runtime='nodejs';
export async function POST(request:Request){
 const auth=await merchantForRequest(request);if(!auth)return Response.json({error:'Valid active merchant API key required.'},{status:401});
 let body:{feedUrl?:unknown};try{body=await request.json();}catch{return Response.json({error:'Invalid JSON.'},{status:400});}
 if(typeof body.feedUrl!=='string'||body.feedUrl.length>2048)return Response.json({error:'A public HTTPS JSON or CSV feed URL is required.'},{status:400});
 try{
  const url=new URL(body.feedUrl);
  const response=await fetchPublicFeed(url.href);
  const rows=feedRows(response,/^\\s*[\\[{]/.test(response)?'application/json':'text/csv');
  const results:unknown[]=[],errors:string[]=[];
  for(const row of rows.slice(0,50)){
   try{results.push(await publishMerchantItem(auth.merchant,row));}
   catch(e){errors.push(e instanceof Error?e.message:'Item import failed.');}
  }
  return Response.json({imported:results.length,results,errors:errors.slice(0,10)},{status:results.length?201:422,headers:{'Cache-Control':'no-store'}});
 }catch(error){return Response.json({error:error instanceof Error?error.message:'Unable to read feed.'},{status:400});}
}
