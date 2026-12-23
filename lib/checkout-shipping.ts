import { configuredParcel, quoteOto, shippingReady, type Parcel, type ShippingAddress, type ShippingProvider } from './providers/shipping';
export function parseShippingAddress(value:unknown):ShippingAddress|null {
 if(!value||typeof value!=='object')return null;
 const v=value as Record<string,unknown>;
 const str=(key:string,max:number)=>typeof v[key]==='string'?(v[key] as string).trim().slice(0,max):'';
 const a={name:str('name',100),phone:str('phone',25),email:str('email',254),country:str('country',2).toUpperCase(),
  city:str('city',80),district:str('district',80),street:str('street',250)};
 if(a.name.length<2||!/^\+?[0-9 ]{8,20}$/.test(a.phone)||!/^\S+@\S+\.\S+$/.test(a.email)||
  !['EG','SA','AE','US'].includes(a.country)||a.city.length<2||a.district.length<2||a.street.length<5)return null;
 return a;
}
type ShippingQuote={provider:ShippingProvider;amountMinor:number;currency:string;parcel:Parcel;source:'carrier'|'contract';etaHours:number|null};
export async function shippingQuote(origin:string,currency:string,address:ShippingAddress):Promise<ShippingQuote|null> {
 const parcel=configuredParcel();if(!parcel)return null;
 if(address.country==='EG'&&currency==='EGP'&&shippingReady('bosta')){
  try{
   const rates=JSON.parse(process.env.FOMO_BOSTA_RATES_JSON||'{}') as Record<string,{amountMinor:number;etaHours?:number}>;
   const rate=Object.entries(rates).find(([city])=>city.toLowerCase()===address.city.toLowerCase())?.[1];
   if(rate&&Number.isSafeInteger(rate.amountMinor)&&rate.amountMinor>0)return {provider:'bosta',amountMinor:rate.amountMinor,currency,parcel,source:'contract',etaHours:Number.isFinite(rate.etaHours)?Number(rate.etaHours):null};
  }catch{}
 }
 if(['SA','AE'].includes(address.country)&&['SAR','AED'].includes(currency)&&shippingReady('oto')){
  try{const amount=await quoteOto(origin,address.city,currency,parcel);
   if(amount)return {provider:'oto',amountMinor:amount,currency,parcel,source:'carrier',etaHours:null};
  }catch{}
 }
 return null;
}
