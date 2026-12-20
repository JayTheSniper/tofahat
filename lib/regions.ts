export const regions={
 EG:{name:{ar:'مصر',en:'Egypt'},currency:'EGP',cities:[
  {ar:'القاهرة',en:'Cairo'},{ar:'الجيزة',en:'Giza'},{ar:'الإسكندرية',en:'Alexandria'}
 ],payments:['InstaPay','Vodafone Cash','Fawry']},
 SA:{name:{ar:'السعودية',en:'Saudi Arabia'},currency:'SAR',cities:[
  {ar:'الرياض',en:'Riyadh'},{ar:'جدة',en:'Jeddah'},{ar:'الدمام',en:'Dammam'}
 ],payments:['Mada','Apple Pay','STC Pay']}
} as const;
export type Region=keyof typeof regions;
export type RegionSelection={region:Region;city:string}|null;
export function validRegion(value:unknown):RegionSelection{
 if(!value||typeof value!=='object')return null;
 const v=value as {region?:unknown;city?:unknown};
 if(v.region!=='EG'&&v.region!=='SA')return null;
 if(typeof v.city!=='string'||(v.city!==''&&!regions[v.region].cities.some(c=>c.en===v.city)))return null;
 return {region:v.region,city:v.city};
}
export function matchesRegion(city:string,selection:RegionSelection):boolean{
 if(!selection)return true;
 const normalized=(s:string)=>s.toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').trim();
 const cities=regions[selection.region].cities.filter(c=>!selection.city||c.en===selection.city);
 return cities.some(c=>[c.ar,c.en].some(n=>normalized(n)===normalized(city)));
}
