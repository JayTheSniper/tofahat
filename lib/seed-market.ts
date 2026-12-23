export type SeedMarketListing={id:string;owner_id:string;title:string;city:string;district:string;image_url:string;market_category:'phones'|'audio'|'electronics';price_piasters:number;store_name:string;rating:number;distance_km:number;tier:'store'|'instant'|'sale';demo:true;video_url:string|null};
// Clearly marked demo inventory. Never represents a real merchant, stock, rating or delivery quote.
export const seedMarketListings:SeedMarketListing[]=[
 {id:'demo-iphone-15-pro',owner_id:'demo-bostan-store',title:'iPhone 15 Pro · عرض تجريبي',city:'Cairo',district:'Al-Bostan Mall',image_url:'',market_category:'phones',price_piasters:8990000,store_name:'متجر تجريبي · البستان مول',rating:4.9,distance_km:2.4,tier:'store',demo:true,video_url:null},
 {id:'demo-airpods-pro',owner_id:'demo-madinaty-store',title:'AirPods Pro · عرض تجريبي',city:'Madinaty',district:'Madinaty',image_url:'',market_category:'audio',price_piasters:1090000,store_name:'متجر تجريبي · مدينتي',rating:4.9,distance_km:1.8,tier:'instant',demo:true,video_url:null},
 {id:'demo-anker-bundle',owner_id:'demo-bostan-store',title:'Anker bundle · SALE · عرض تجريبي',city:'Cairo',district:'Al-Bostan Mall',image_url:'',market_category:'electronics',price_piasters:1500000,store_name:'متجر تجريبي · البستان مول',rating:4.9,distance_km:2.4,tier:'sale',demo:true,video_url:null},
];
