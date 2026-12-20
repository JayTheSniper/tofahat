import { merchantForRequest, publishMerchantItem } from '@/lib/merchant-api';
export const runtime='nodejs';
export async function POST(request:Request){
 const auth=await merchantForRequest(request);if(!auth)return Response.json({error:'Valid active merchant API key required.'},{status:401});
 let input:Record<string,unknown>;try{input=await request.json();}catch{return Response.json({error:'Invalid JSON.'},{status:400});}
 try{
  const result=await publishMerchantItem(auth.merchant,input);
  return Response.json({ok:true,...result},{status:201,headers:{'Cache-Control':'no-store'}});
 }catch(error){
  const message=error instanceof Error?error.message:'Invalid item.';
  return Response.json({error:message},{status:message==='Could not create listing.'||message==='Could not start auction.'?503:400});
 }
}
