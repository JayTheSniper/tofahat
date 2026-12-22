const countries:Record<string,string>={
 EG:'Egypt',SA:'Saudi Arabia',AE:'United Arab Emirates',BH:'Bahrain',KW:'Kuwait',OM:'Oman',QA:'Qatar',
 GB:'United Kingdom',US:'United States',CA:'Canada',IN:'India',PK:'Pakistan',BD:'Bangladesh',CN:'China'
};

function clean(value:string|null){
 if(!value)return '';
 try{return decodeURIComponent(value.replace(/\+/g,' ')).replace(/[<>\u0000-\u001f]/g,'').trim().slice(0,80);}catch{return '';}
}
function result(city:string,country:string,source:'network'|'browser'){
 if(!city&&!country)return Response.json({location:null},{headers:{'Cache-Control':'no-store'}});
 const label=[city,country].filter(Boolean).join(', ');
 return Response.json({location:{city:city||country,country,label,source}},{headers:{'Cache-Control':'no-store'}});
}

export async function GET(request:Request){
 const url=new URL(request.url),latitude=Number(url.searchParams.get('lat')),longitude=Number(url.searchParams.get('lon'));
 if(url.searchParams.has('lat')||url.searchParams.has('lon')){
  if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180){
   return Response.json({error:'Invalid coordinates'},{status:400,headers:{'Cache-Control':'no-store'}});
  }
  try{
   const response=await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&lat=${latitude}&lon=${longitude}`,{
    headers:{'Accept-Language':request.headers.get('accept-language')?.split(',')[0]||'en','User-Agent':'FomoDeal location prefill'},
    signal:AbortSignal.timeout(4500),cache:'no-store'
   });
   if(response.ok){
    const payload=await response.json() as {address?:Record<string,unknown>};
    const address=payload.address||{};
    const city=String(address.city||address.town||address.village||address.municipality||address.suburb||address.county||'');
    const country=String(address.country||'');
    return result(clean(city),clean(country),'browser');
   }
  }catch{}
  return result('','', 'browser');
 }

 const headers=request.headers;
 const city=clean(headers.get('x-vercel-ip-city')||headers.get('cf-ipcity'));
 const code=clean(headers.get('x-vercel-ip-country')||headers.get('cf-ipcountry')).toUpperCase();
 const country=countries[code]||code;
 return result(city,country,'network');
}
