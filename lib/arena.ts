export type PublicAuction = {
 id:string; listing_id:string; title:string; category:string; city:string;
 image_url:string; ends_at:string; starts_at:string;
 start_piasters:number; highest_piasters:number|null;
};

export function rushWindow(date:Date, traffic:number) {
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',hour:'2-digit',hourCycle:'h23'}).format(date));
 if(traffic>=70||(hour>=18&&hour<23))return {mode:'Rush',minutes:5};
 if(hour>=9&&hour<18)return {mode:'Standard',minutes:15};
 return {mode:'Off-Peak',minutes:traffic>=35?30:60};
}
export function offerJsonLd(a:PublicAuction,base='https://fomodeal.com') {
 return {'@context':'https://schema.org','@type':'Offer',name:a.title,
  url:base+'/listing/'+encodeURIComponent(a.listing_id),
  priceCurrency:'EGP',price:(a.highest_piasters??a.start_piasters)/100,
  priceValidUntil:a.ends_at,availability:'https://schema.org/InStock',
  itemOffered:{'@type':'Product',name:a.title},
  ...(a.image_url?{image:a.image_url}:{})};
}
