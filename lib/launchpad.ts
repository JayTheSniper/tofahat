import { normalizePhone } from './phone';
import { marketCategories } from './market-categories';

export const launchAgreementVersion='merchant-digital-v1';
export const launchPromoDefault='FOMO2027';
export const launchLimit=10;
export const launchConditions=['like_new','good','fair','unknown'] as const;
export type LaunchCondition=typeof launchConditions[number];
export type LaunchMode='auction'|'fixed'|'boost';

export function launchCode(value:unknown):string{
 if(typeof value!=='string')return '';
 const code=value.trim().toUpperCase();
 return /^[A-Z0-9_-]{3,64}$/.test(code)?code:'';
}
export function launchStoreDetails(value:Record<string,unknown>){
 const name=typeof value.name==='string'?value.name.trim():'',city=typeof value.city==='string'?value.city.trim():'';
 const phone=typeof value.phone==='string'?normalizePhone(value.phone):null;
 if(name.length<2||name.length>100||city.length<2||city.length>80||!phone||value.agreement!==true)return null;
 return {name,city,phone,promo:launchCode(value.promo)};
}
export function launchItemDetails(value:Record<string,unknown>){
 const title=typeof value.title==='string'?value.title.trim():'',category=String(value.category||'');
 const condition=String(value.condition||''),mode=String(value.mode||''),price=Number(value.price);
 const notes=typeof value.notes==='string'?value.notes.trim().slice(0,500):'';
 const sku=typeof value.sku==='string'?value.sku:'';
 if(title.length<2||title.length>120||!marketCategories.some(c=>c===category)||!launchConditions.some(c=>c===condition)||
  !['auction','fixed','boost'].includes(mode)||!Number.isFinite(price)||price<1||price>10000000||!/^[a-z0-9-]{12,64}$/i.test(sku))return null;
 return {title,category,condition,mode:mode as LaunchMode,price:Math.round(price*100),notes,sku};
}
