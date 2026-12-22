import { authenticatedSupabase, serviceSupabase } from '@/lib/supabase-request';

export async function POST(request:Request){
 const auth=await authenticatedSupabase(request);
 if(!auth)return Response.json({error:'Sign in with a verified phone to activate a store.'},{status:401});
 if(!auth.user.phone_confirmed_at)return Response.json({error:'Verify the store owner phone by OTP first.'},{status:403});
 let input:unknown;try{input=await request.json();}catch{return Response.json({error:'Invalid JSON.'},{status:400});}
 if(!input||typeof input!=='object')return Response.json({error:'Invalid activation details.'},{status:400});
 const value=input as Record<string,unknown>;
 const memberCode=typeof value.memberCode==='string'?value.memberCode.trim().toLowerCase():'';
 const storeName=typeof value.storeName==='string'?value.storeName.trim():'';
 const city=typeof value.city==='string'?value.city.trim():'';
 const category=value.category;
 const latitude=Number(value.latitude),longitude=Number(value.longitude),accuracy=Number(value.accuracy);
 const categories=['cafe','restaurant','barbershop','pharmacy','retail'];
 if(!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(memberCode)||storeName.length<2||storeName.length>100||city.length<2||city.length>80||
  !categories.includes(String(category))||!Number.isFinite(latitude)||latitude < -90||latitude>90||!Number.isFinite(longitude)||longitude < -180||longitude>180||
  !Number.isInteger(accuracy)||accuracy<1||accuracy>1000||value.agreementVersion!=='merchant-digital-v1'||value.agreementAccepted!==true){
  return Response.json({error:'Review the store details, GPS location, and agreement.'},{status:400});
 }
 const service=serviceSupabase();if(!service)return Response.json({error:'Store activation service is not configured.'},{status:503});
 const {data,error}=await service.rpc('activate_field_store_v1',{p_owner:auth.user.id,p_member_code:memberCode,p_store_name:storeName,
  p_city:city,p_category:category as string,p_latitude:latitude,p_longitude:longitude,p_accuracy:accuracy,p_agreement_version:'merchant-digital-v1'});
 if(error)return Response.json({error:error.message.includes('Team invitation unavailable')?'Team invitation is unavailable.':
  error.message.includes('Store already activated')?'This store is already linked to a different team member.':'Store activation could not be completed.'},{status:409});
 return Response.json({activation:data},{status:201,headers:{'Cache-Control':'no-store'}});
}
