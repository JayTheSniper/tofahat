import { authenticatedSupabase } from '@/lib/supabase-request';

export async function POST(request:Request) {
  const auth=await authenticatedSupabase(request);
  if(!auth)return Response.json({error:'Sign in required.'},{status:401});
  let input:{auctionId?:unknown;requestId?:unknown};
  try{input=await request.json();}catch{return Response.json({error:'Invalid JSON.'},{status:400});}
  if(typeof input.auctionId!=='string'||!/^[0-9a-f-]{36}$/i.test(input.auctionId)||
     typeof input.requestId!=='string'||!/^[0-9a-f-]{36}$/i.test(input.requestId))
    return Response.json({error:'Invalid claim.'},{status:400});
  const {data,error}=await auth.db.rpc('claim_reverse_drop_v1',{p_auction:input.auctionId,p_request:input.requestId});
  if(error)return Response.json({error:'This drop is no longer available or requires a verified bidder hold.'},{status:409});
  return Response.json(data);
}
