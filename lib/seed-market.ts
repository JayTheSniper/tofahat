export type MarketCurrency='EGP'|'SAR'|'AED'|'USD';
export type MarketTier='store'|'instant'|'sale';
export type MarketSpec={label:string;value:string};
export type MarketReview={rating:number;title:string;body:string;verified:boolean};
export type SeedMarketStore={
 slug:string;owner_id:string;name:string;city:string;district:string;location:string;
 rating:number;review_count:number;completed_deliveries:number;distance_km:number;
 verified:boolean;demo:true;
};
export type SeedMarketListing={
 id:string;owner_id:string;store_slug:string;store_name:string;store_rating:number;store_review_count:number;
 store_completed_deliveries:number;store_verified:boolean;title:string;brand:string;model:string;
 city:string;district:string;location:string;image_url:string;image_urls:string[];
 market_category:'phones'|'audio'|'electronics'|'computers'|'gaming'|'accessories';
 price_piasters:number;original_price_piasters:number|null;currency:MarketCurrency;
 condition:string;description:string;warranty:string;specs:MarketSpec[];reviews:MarketReview[];
 distance_km:number;tier:MarketTier;boosted:boolean;demo:true;video_url:string|null;
};

// These records are marked as examples in the UI. They never represent live stock, real ratings, or an active warranty.
export const seedMarketStores:SeedMarketStore[]=[
 {slug:'techmart-bostan-demo',owner_id:'demo-bostan-store',name:'تك مارت · مول البستان',city:'القاهرة',district:'مول البستان',location:'مول البستان، القاهرة',rating:4.9,review_count:148,completed_deliveries:286,distance_km:1.2,verified:true,demo:true},
 {slug:'madinaty-mobile-demo',owner_id:'demo-madinaty-store',name:'مدينتي للإلكترونيات',city:'القاهرة',district:'مدينتي',location:'مدينتي، القاهرة',rating:4.8,review_count:96,completed_deliveries:174,distance_km:2.8,verified:true,demo:true},
 {slug:'riyadh-tech-demo',owner_id:'demo-riyadh-store',name:'تقنية الرياض',city:'الرياض',district:'الرياض',location:'الرياض',rating:4.9,review_count:204,completed_deliveries:391,distance_km:2.1,verified:true,demo:true},
 {slug:'dubai-devices-demo',owner_id:'demo-dubai-store',name:'أجهزة دبي',city:'دبي',district:'دبي',location:'دبي',rating:4.8,review_count:132,completed_deliveries:247,distance_km:3.6,verified:true,demo:true},
];

const sampleReview:MarketReview={rating:5,title:'تجربة شراء نموذجية',body:'هذا تقييم توضيحي ضمن بيانات العرض، وليس تقييماً من مشترٍ حقيقي.',verified:false};
function product(input:Omit<SeedMarketListing,'store_name'|'store_rating'|'store_review_count'|'store_completed_deliveries'|'store_verified'|'demo'>):SeedMarketListing{
 const store=seedMarketStores.find(item=>item.slug===input.store_slug)!;
 return {...input,store_name:store.name,store_rating:store.rating,store_review_count:store.review_count,
  store_completed_deliveries:store.completed_deliveries,store_verified:store.verified,demo:true};
}

export const seedMarketListings:SeedMarketListing[]=[
 product({id:'sample-iphone-15-pro',owner_id:'demo-bostan-store',store_slug:'techmart-bostan-demo',title:'iPhone 15 Pro · سعة 256 جيجابايت',brand:'Apple',model:'iPhone 15 Pro',city:'القاهرة',district:'مول البستان',location:'مول البستان، القاهرة',image_url:'',image_urls:[],market_category:'phones',price_piasters:4399000,original_price_piasters:null,currency:'EGP',condition:'ممتاز',description:'مثال توضيحي لهاتف بحالة ممتازة ومواصفات كاملة.',warranty:'مثال: ضمان لمدة 12 شهراً',specs:[{label:'السعة',value:'256 جيجابايت'},{label:'الحالة',value:'ممتاز'},{label:'الموقع',value:'مول البستان، القاهرة'}],reviews:[sampleReview],distance_km:1.2,tier:'store',boosted:true,video_url:null}),
 product({id:'sample-airpods-pro',owner_id:'demo-bostan-store',store_slug:'techmart-bostan-demo',title:'AirPods Pro · الجيل الثاني',brand:'Apple',model:'AirPods Pro 2',city:'القاهرة',district:'مول البستان',location:'مول البستان، القاهرة',image_url:'',image_urls:[],market_category:'audio',price_piasters:799900,original_price_piasters:null,currency:'EGP',condition:'جديد',description:'مثال توضيحي لسماعات مع علبة الشحن وملحقاتها.',warranty:'مثال: ضمان لمدة 12 شهراً',specs:[{label:'الاتصال',value:'Bluetooth'},{label:'الحالة',value:'جديد'},{label:'الموقع',value:'مول البستان، القاهرة'}],reviews:[sampleReview],distance_km:1.2,tier:'instant',boosted:false,video_url:null}),
 product({id:'sample-anker-bundle',owner_id:'demo-bostan-store',store_slug:'techmart-bostan-demo',title:'باقة Anker للشحن السريع',brand:'Anker',model:'Power Bundle',city:'القاهرة',district:'مول البستان',location:'مول البستان، القاهرة',image_url:'',image_urls:[],market_category:'electronics',price_piasters:109900,original_price_piasters:149900,currency:'EGP',condition:'جديد',description:'مثال توضيحي لباقة شحن سريعة من Anker.',warranty:'مثال: ضمان لمدة 12 شهراً',specs:[{label:'العلامة التجارية',value:'Anker'},{label:'الحالة',value:'جديد'},{label:'الموقع',value:'مول البستان، القاهرة'}],reviews:[sampleReview],distance_km:1.2,tier:'sale',boosted:false,video_url:null}),
 product({id:'sample-iphone-16-madinaty',owner_id:'demo-madinaty-store',store_slug:'madinaty-mobile-demo',title:'iPhone 16 · سعة 128 جيجابايت',brand:'Apple',model:'iPhone 16',city:'القاهرة',district:'مدينتي',location:'مدينتي، القاهرة',image_url:'',image_urls:[],market_category:'phones',price_piasters:5199000,original_price_piasters:null,currency:'EGP',condition:'جديد',description:'مثال توضيحي لهاتف جديد مع ضمان مذكور من البائع.',warranty:'مثال: ضمان لمدة 12 شهراً',specs:[{label:'السعة',value:'128 جيجابايت'},{label:'الحالة',value:'جديد'},{label:'الموقع',value:'مدينتي، القاهرة'}],reviews:[sampleReview],distance_km:2.8,tier:'instant',boosted:false,video_url:null}),
 product({id:'sample-galaxy-s24-riyadh',owner_id:'demo-riyadh-store',store_slug:'riyadh-tech-demo',title:'Samsung Galaxy S24 · سعة 256 جيجابايت',brand:'Samsung',model:'Galaxy S24',city:'الرياض',district:'الرياض',location:'الرياض',image_url:'',image_urls:[],market_category:'phones',price_piasters:329900,currency:'SAR',original_price_piasters:null,condition:'جديد',description:'مثال توضيحي لهاتف ذكي مع ضمان مذكور من البائع.',warranty:'مثال: ضمان لمدة 12 شهراً',specs:[{label:'السعة',value:'256 جيجابايت'},{label:'الحالة',value:'جديد'},{label:'الموقع',value:'الرياض'}],reviews:[sampleReview],distance_km:2.1,tier:'store',boosted:false,video_url:null}),
 product({id:'sample-macbook-air-dubai',owner_id:'demo-dubai-store',store_slug:'dubai-devices-demo',title:'MacBook Air · شريحة M3',brand:'Apple',model:'MacBook Air M3',city:'دبي',district:'دبي',location:'دبي',image_url:'',image_urls:[],market_category:'computers',price_piasters:499900,currency:'AED',original_price_piasters:null,condition:'جديد',description:'مثال توضيحي لجهاز MacBook Air بمواصفات عرض.',warranty:'مثال: ضمان لمدة 12 شهراً',specs:[{label:'الشريحة',value:'Apple M3'},{label:'الحالة',value:'جديد'},{label:'الموقع',value:'دبي'}],reviews:[sampleReview],distance_km:3.6,tier:'instant',boosted:false,video_url:null}),
 product({id:'sample-watch-bostan',owner_id:'demo-bostan-store',store_slug:'techmart-bostan-demo',title:'ساعة Apple Watch Series 9',brand:'Apple',model:'Watch Series 9',city:'القاهرة',district:'مول البستان',location:'مول البستان، القاهرة',image_url:'',image_urls:[],market_category:'accessories',price_piasters:1499000,original_price_piasters:null,currency:'EGP',condition:'جديد',description:'مثال توضيحي لساعة ذكية من متجر مول البستان.',warranty:'مثال توضيحي؛ تفاصيل الضمان من المتجر',specs:[{label:'المقاس',value:'45 مم'},{label:'الحالة',value:'جديد'},{label:'الموقع',value:'مول البستان، القاهرة'}],reviews:[sampleReview],distance_km:1.2,tier:'instant',boosted:false,video_url:null}),
 product({id:'sample-fragrance-bostan',owner_id:'demo-bostan-store',store_slug:'techmart-bostan-demo',title:'عطر فاخر · إصدار تجريبي',brand:'FomoDeal',model:'Fragrance sample',city:'القاهرة',district:'مول البستان',location:'مول البستان، القاهرة',image_url:'',image_urls:[],market_category:'electronics',price_piasters:189900,original_price_piasters:null,currency:'EGP',condition:'جديد',description:'مثال توضيحي لفئة العطور؛ بيانات المنتج غير فعلية.',warranty:'لا ينطبق على هذا المثال التوضيحي',specs:[{label:'الفئة',value:'عطور'},{label:'الحالة',value:'جديد'},{label:'الموقع',value:'مول البستان، القاهرة'}],reviews:[sampleReview],distance_km:1.2,tier:'instant',boosted:false,video_url:null}),
];

export function getSeedMarketListing(id:string){return seedMarketListings.find(item=>item.id===id)||null;}
export function getSeedMarketStore(slug:string){return seedMarketStores.find(store=>store.slug===slug)||null;}
export function getSeedListingsForStore(slug:string){return seedMarketListings.filter(item=>item.store_slug===slug);}
