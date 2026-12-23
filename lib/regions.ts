export const regions={
 EG:{name:{ar:'مصر',en:'Egypt'},currency:'EGP',cities:[
  {ar:'القاهرة',en:'Cairo'},{ar:'مدينتي',en:'Madinaty'},{ar:'المعادي',en:'Maadi'},{ar:'الجيزة',en:'Giza'},{ar:'الإسكندرية',en:'Alexandria'}
 ],payments:['InstaPay','Vodafone Cash','Fawry']},
 SA:{name:{ar:'السعودية',en:'Saudi Arabia'},currency:'SAR',cities:[
  {ar:'الرياض',en:'Riyadh'},{ar:'العليا',en:'Olaya'},{ar:'جدة',en:'Jeddah'},{ar:'الدمام',en:'Dammam'}
 ],payments:['Mada','Apple Pay','STC Pay']},
 AE:{name:{ar:'الإمارات',en:'United Arab Emirates'},currency:'AED',cities:[
  {ar:'دبي',en:'Dubai'},{ar:'أبوظبي',en:'Abu Dhabi'},{ar:'الشارقة',en:'Sharjah'}
 ],payments:['Apple Pay','Visa','Tabby']},
 US:{name:{ar:'الولايات المتحدة',en:'United States'},currency:'USD',cities:[
  {ar:'نيويورك',en:'New York'},{ar:'لوس أنجلوس',en:'Los Angeles'},{ar:'ميامي',en:'Miami'}
 ],payments:['Card','Apple Pay']}
} as const;
export type Region=keyof typeof regions;
export type RegionSelection={region:Region;city:string}|null;
export function validRegion(value:unknown):RegionSelection{
 if(!value||typeof value!=='object')return null;
 const v=value as {region?:unknown;city?:unknown};
 if(v.region!=='EG'&&v.region!=='SA'&&v.region!=='AE'&&v.region!=='US')return null;
 if(typeof v.city!=='string'||(v.city!==''&&!regions[v.region].cities.some(c=>c.en===v.city)))return null;
 return {region:v.region,city:v.city};
}
// IP location is approximate. Unknown cities retain the country without filtering the feed.
export function regionFromLocation(country:string|null,city:string|null):RegionSelection{
 const code=country?.toUpperCase();
 if(code!=='EG'&&code!=='SA'&&code!=='AE'&&code!=='US')return null;
 const normalize=(value:string)=>value.toLowerCase().normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').trim();
 const match=city&&regions[code].cities.find(item=>normalize(item.en)===normalize(city)||normalize(item.ar)===normalize(city));
 return {region:code,city:match?match.en:''};
}
export function matchesRegion(city:string,selection:RegionSelection):boolean{
 if(!selection)return true;
 const normalized=(s:string)=>s.toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').trim();
 const cities=regions[selection.region].cities.filter(c=>!selection.city||c.en===selection.city);
 return cities.some(c=>[c.ar,c.en].some(n=>normalized(n)===normalized(city)));
}

// Match a device position to a supported city without sending coordinates to the server.
const cityCenters:Partial<Record<string,readonly [number,number]>>={
 Cairo:[30.0444,31.2357],Madinaty:[30.095,31.65],Maadi:[29.96,31.26],Giza:[30.013,31.208],Alexandria:[31.2001,29.9187],
 Riyadh:[24.7136,46.6753],Olaya:[24.695,46.687],Jeddah:[21.4858,39.1925],Dammam:[26.4207,50.0888],
 Dubai:[25.2048,55.2708],'Abu Dhabi':[24.4539,54.3773],Sharjah:[25.3463,55.4209],
 'New York':[40.7128,-74.006],'Los Angeles':[34.0522,-118.2437],Miami:[25.7617,-80.1918]
};
export function regionFromCoordinates(latitude:number,longitude:number):RegionSelection{
 if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)return null;
 const radians=(n:number)=>n*Math.PI/180;
 let closest:RegionSelection=null,best=40;
 for(const region of Object.keys(regions) as Region[]){
  for(const city of regions[region].cities){
   const center=cityCenters[city.en];if(!center)continue;
   const dLat=radians(center[0]-latitude),dLon=radians(center[1]-longitude);
   const h=Math.sin(dLat/2)**2+Math.cos(radians(latitude))*Math.cos(radians(center[0]))*Math.sin(dLon/2)**2;
   const distance=6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(Math.max(0,1-h)));
   if(distance<best){best=distance;closest={region,city:city.en};}
  }
 }
 return closest;
}
