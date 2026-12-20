export const marketCategories = ['phones','accessories','computers','audio','gaming','appliances','electronics'] as const;
export type MarketCategory = typeof marketCategories[number];
export const categoryNames: Record<MarketCategory,{ar:string;en:string}> = {
 phones:{ar:'الموبايلات',en:'Phones'},accessories:{ar:'الإكسسوارات',en:'Accessories'},
 computers:{ar:'الكمبيوتر والتابلت',en:'Computers & tablets'},audio:{ar:'الصوتيات',en:'Audio'},
 gaming:{ar:'الألعاب والأجهزة',en:'Gaming hardware'},appliances:{ar:'الأجهزة المنزلية',en:'Home appliances'},electronics:{ar:'إلكترونيات أخرى',en:'Other electronics'}
};
export const roles = ['buyer','seller','retail','wholesale','supplier'] as const;
export type MarketRole = typeof roles[number];
export const roleNames:Record<MarketRole,{ar:string;en:string}> = {
 buyer:{ar:'مشتري',en:'Buyer'},seller:{ar:'بائع فردي',en:'Individual seller'},
 retail:{ar:'تاجر قطاعي',en:'Retailer'},wholesale:{ar:'تاجر جملة',en:'Wholesaler'},supplier:{ar:'مورد',en:'Supplier'}
};
export const marketCities = ['Cairo','Giza','Alexandria','Riyadh','Jeddah','Dubai'] as const;
export type MarketCity = typeof marketCities[number];
export type MarketPreferences = {cities?:MarketCity[]; role:MarketRole|null; categories:MarketCategory[]; alerts:boolean; keywords?:string};
export const defaultPreferences:MarketPreferences={role:null,categories:[],alerts:false};
export function readPreferences():MarketPreferences {
 try {
  const raw=JSON.parse(localStorage.getItem('tofahat-market-preferences')||'null');
  if(!raw||typeof raw!=='object')return defaultPreferences;
  return {cities:Array.isArray(raw.cities)?raw.cities.filter((c:MarketCity)=>marketCities.includes(c)):[],role:roles.includes(raw.role)?raw.role:null,
   categories:Array.isArray(raw.categories)?raw.categories.filter((c:MarketCategory)=>marketCategories.includes(c)):[],
   alerts:raw.alerts===true,keywords:typeof raw.keywords==='string'?raw.keywords.slice(0,200):''};
 }catch{return defaultPreferences;}
}

export function matchesInterests(category:MarketCategory,title:string,prefs:MarketPreferences){
 const normalize=(s:string)=>s.toLowerCase().replace(/[ً-ٰٟ]/g,'').trim();
 const keywords=(prefs.keywords||'').split(/[,،]/).map(normalize).filter(Boolean);
 return (!prefs.categories.length||prefs.categories.includes(category)) &&
  (!keywords.length||keywords.some(k=>normalize(title).includes(k)));
}

export const cityLabels:Record<MarketCity,string> = {Cairo:'القاهرة',Giza:'الجيزة',Alexandria:'الإسكندرية',Riyadh:'الرياض',Jeddah:'جدة',Dubai:'دبي'};
export function matchesCity(city:string,prefs:MarketPreferences){return !prefs.cities?.length||prefs.cities.some(c=>c.toLowerCase()===city.toLowerCase()||cityLabels[c]===city);}
