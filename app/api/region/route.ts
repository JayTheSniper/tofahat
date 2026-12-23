import { regionFromLocation } from '@/lib/regions';

export async function GET(request:Request){
 let city=request.headers.get('x-vercel-ip-city');
 try{if(city)city=decodeURIComponent(city);}catch{city=null;}
 return Response.json({selection:regionFromLocation(request.headers.get('x-vercel-ip-country'),city)},
  {headers:{'Cache-Control':'private, no-store'}});
}
