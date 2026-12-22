export const marketCategories = ['phones','accessories','computers','audio','gaming','electronics'] as const;
export type MarketCategory = typeof marketCategories[number] | 'appliances';
export const categoryNames: Record<MarketCategory,{ar:string;en:string}> = {
 phones:{ar:'الموبايلات',en:'Phones'},accessories:{ar:'الإكسسوارات',en:'Accessories'},
 computers:{ar:'الكمبيوتر والتابلت',en:'Computers & tablets'},audio:{ar:'الصوتيات',en:'Audio'},
 gaming:{ar:'الألعاب والأجهزة',en:'Gaming hardware'},appliances:{ar:'الأجهزة المنزلية',en:'Home appliances'},electronics:{ar:'إلكترونيات أخرى',en:'Other electronics'}
};

export const marketQuickFilters = ['all','iphone','mac-ipad','gaming-perfume','nearby','wholesale'] as const;
export type MarketQuickFilter = typeof marketQuickFilters[number];
export const marketQuickFilterNames:Record<MarketQuickFilter,{ar:string;en:string}> = {
 all:{ar:'الكل 🔥',en:'All 🔥'},
 iphone:{ar:'آيفون 📱',en:'iPhone 📱'},
 'mac-ipad':{ar:'ماك وآيباد 💻',en:'Mac & iPad 💻'},
 'gaming-perfume':{ar:'ألعاب وعطور 🎮',en:'Gaming & fragrance 🎮'},
 nearby:{ar:'عروض جنبك ☕',en:'Nearby offers ☕'},
 wholesale:{ar:'تصفيات الجملة 🏷️',en:'Wholesale lots 🏷️'}
};
export function isMarketQuickFilter(value:string):value is MarketQuickFilter {
 return marketQuickFilters.some(filter=>filter===value);
}
function normalizedListingText(value:string):string {
 return value.toLowerCase().normalize('NFKC').replace(/[ً-ٰٟ]/g,'').replace(/أ|إ|آ/g,'ا').replace(/ى/g,'ي').trim();
}
export function matchesMarketQuickFilter(filter:MarketQuickFilter,category:MarketCategory,title:string):boolean {
 if(filter==='all')return true;
 const text=normalizedListingText(title);
 if(filter==='iphone')return category==='phones'&&/(iphone|ايفون|اي فون)/i.test(text);
 if(filter==='mac-ipad')return /(macbook|ipad|ماك|ايباد|آيباد)/i.test(text);
 if(filter==='gaming-perfume')return category==='gaming'||/(ps5|playstation|xbox|العاب|ألعاب|creed|aventus|dior|sauvage|عطر|عطور|perfume|fragrance)/i.test(text);
 if(filter==='nearby')return /(coffee|cafe|café|قهوة|كافيه|مقهى|restaurant|مطعم|barber|حلاق|pharmacy|صيدلية)/i.test(text);
 return /(wholesale|bulk|wholesale lot|جملة|بالجملة|تصفيات|lot\s+of\s+\d+)/i.test(text);
}
export const roles = ['buyer','seller','retail','wholesale','supplier'] as const;
export type MarketRole = typeof roles[number];
export const roleNames:Record<MarketRole,{ar:string;en:string}> = {
 buyer:{ar:'مشتري',en:'Buyer'},seller:{ar:'بائع فردي',en:'Individual seller'},
 retail:{ar:'تاجر قطاعي',en:'Retailer'},wholesale:{ar:'تاجر جملة',en:'Wholesaler'},supplier:{ar:'مورد',en:'Supplier'}
};
export const marketCities = ['Cairo','Giza','Alexandria','Riyadh','Jeddah','Dubai'] as const;
export type MarketCity = typeof marketCities[number];
export const cityNames:Record<MarketCity,{ar:string;en:string}>={Cairo:{ar:'القاهرة',en:'Cairo'},Giza:{ar:'الجيزة',en:'Giza'},Alexandria:{ar:'الإسكندرية',en:'Alexandria'},Riyadh:{ar:'الرياض',en:'Riyadh'},Jeddah:{ar:'جدة',en:'Jeddah'},Dubai:{ar:'دبي',en:'Dubai'}};
export type MarketPreferences = {role:MarketRole|null; categories:MarketCategory[]; cities?:MarketCity[]; alerts:boolean; keywords?:string};
export const defaultPreferences:MarketPreferences={role:null,categories:[],alerts:false};
export function readPreferences():MarketPreferences {
 try {
  const raw=JSON.parse(localStorage.getItem('tofahat-market-preferences')||'null');
  if(!raw||typeof raw!=='object')return defaultPreferences;
  return {role:roles.includes(raw.role)?raw.role:null,
   categories:Array.isArray(raw.categories)?raw.categories.filter((c:MarketCategory)=>marketCategories.some(active=>active===c)):[],
   cities:Array.isArray(raw.cities)?raw.cities.filter((c:MarketCity)=>marketCities.includes(c)):[],
   alerts:raw.alerts===true,keywords:typeof raw.keywords==='string'?raw.keywords.slice(0,200):''};
 }catch{return defaultPreferences;}
}

export function matchesInterests(category:MarketCategory,title:string,prefs:MarketPreferences,city?:string){
 const normalize=(s:string)=>s.toLowerCase().replace(/[ً-ٰٟ]/g,'').trim();
 const keywords=(prefs.keywords||'').split(/[,،]/).map(normalize).filter(Boolean);
 return (!prefs.cities?.length||!city||prefs.cities.some(c=>normalize(c)===normalize(city)||normalize(cityNames[c].ar)===normalize(city))) &&
  (!prefs.categories.length||prefs.categories.includes(category)) &&
  (!keywords.length||keywords.some(k=>normalize(title).includes(k)));
}
