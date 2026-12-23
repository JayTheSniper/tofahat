import { publicCommerceStatus } from '@/lib/commerce-revenue';
export async function GET(request:Request) {
 const id=new URL(request.url).searchParams.get('userId')||'';
 if(!/^[0-9a-f-]{36}$/i.test(id))return Response.json({verified:false},{status:400});
 try{return Response.json(await publicCommerceStatus(id),{headers:{'Cache-Control':'no-store'}});}
 catch{return Response.json({verified:false},{headers:{'Cache-Control':'no-store'}});}
}
