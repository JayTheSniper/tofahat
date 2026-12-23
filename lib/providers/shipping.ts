export type ShippingProvider='bosta'|'oto';
export type Parcel={weight:number;width:number;length:number;height:number};
export type ShippingAddress={name:string;phone:string;email:string;country:string;city:string;district:string;street:string};
export type ShippingOrder={id:string;title:string;amountMinor:number;currency:string;address:ShippingAddress;parcel:Parcel};
export interface ShippingAdapter {
 id:ShippingProvider;
 create(order:ShippingOrder):Promise<{reference:string;tracking:string|null}>;
}
async function post(url:string,token:string,body:unknown) {
 const r=await fetch(url,{method:'POST',headers:{Authorization:token,'Content-Type':'application/json'},
  body:JSON.stringify(body),signal:AbortSignal.timeout(15000),cache:'no-store'});
 if(!r.ok)throw new Error('Carrier request failed');
 return await r.json() as Record<string,unknown>;
}
let otoToken:{value:string;expires:number}|null=null;
async function otoAuthorization() {
 if(otoToken&&otoToken.expires>Date.now()+60000)return 'Bearer '+otoToken.value;
 if(!process.env.OTO_REFRESH_TOKEN)throw new Error('OTO is not configured');
 const data=await post('https://api.tryoto.com/rest/v2/refreshToken','', {refresh_token:process.env.OTO_REFRESH_TOKEN});
 const token=data.access_token||data.accessToken;
 if(typeof token!=='string'||!token)throw new Error('OTO token unavailable');
 otoToken={value:token,expires:Date.now()+50*60000};return 'Bearer '+token;
}
export function shippingReady(id:ShippingProvider) {
 return process.env.FOMO_SHIPPING_LIVE==='true' && (id==='bosta'?!!process.env.BOSTA_API_KEY:
  !!(process.env.OTO_REFRESH_TOKEN&&process.env.OTO_PICKUP_LOCATION_CODE));
}
export function configuredParcel():Parcel|null {
 try {
  const p=JSON.parse(process.env.FOMO_DEFAULT_PACKAGE_JSON||'null') as Parcel|null;
  return p&&[p.weight,p.width,p.length,p.height].every(n=>Number.isFinite(n)&&n>0&&n<=1000)?p:null;
 }catch{return null;}
}
const bosta:ShippingAdapter={id:'bosta',async create(order){
 if(!shippingReady('bosta')||order.currency!=='EGP'||order.address.country!=='EG')throw new Error('Bosta is unavailable for this order');
 const a=order.address;
 const result=await post('https://app.bosta.co/api/v2/deliveries?apiVersion=1',process.env.BOSTA_API_KEY||'',{
  type:10,receiver:{firstName:a.name,phone:a.phone,email:a.email},
  dropOffAddress:{city:a.city,district:a.district,firstLine:a.street},
  businessReference:order.id,cod:0,
  specs:{packageType:'Small',packageDetails:{description:order.title,itemsCount:1}},
  goodsInfo:{totalValue:order.amountMinor/100,numberOfItems:1,description:order.title}
 });
 const data=(result.data||result) as Record<string,unknown>;
 const ref=String(data._id||data.id||data.trackingNumber||'');
 if(!ref)throw new Error('Carrier did not return a shipment reference');
 return {reference:ref,tracking:data.trackingNumber?String(data.trackingNumber):null};
}};
const oto:ShippingAdapter={id:'oto',async create(order){
 if(!shippingReady('oto')||!['SAR','AED'].includes(order.currency)||!['SA','AE'].includes(order.address.country))throw new Error('OTO is unavailable for this order');
 const a=order.address,p=order.parcel;
 const result=await post('https://api.tryoto.com/rest/v2/createOrder',await otoAuthorization(),{
  orderId:order.id,pickupLocationCode:process.env.OTO_PICKUP_LOCATION_CODE,createShipment:true,
  ...(process.env.OTO_DELIVERY_OPTION_ID?{deliveryOptionId:Number(process.env.OTO_DELIVERY_OPTION_ID)}:{}),
  payment_method:'paid',amount:order.amountMinor/100,amount_due:0,currency:order.currency,
  packageCount:1,packageWeight:p.weight,boxWidth:p.width,boxLength:p.length,boxHeight:p.height,
  senderName:process.env.OTO_SENDER_NAME||'FomoDeal',
  customer:{name:a.name,email:a.email,mobile:a.phone,address:a.street,district:a.district,city:a.city,country:a.country},
  items:[{name:order.title,price:order.amountMinor/100,quantity:1,sku:order.id}]
 });
 const data=(result.data||result) as Record<string,unknown>;
 const ref=String(data.otoId||data.orderId||'');
 if(!ref)throw new Error('Carrier did not return a shipment reference');
 return {reference:ref,tracking:data.trackingNumber?String(data.trackingNumber):null};
}};
export function shippingAdapter(id:ShippingProvider):ShippingAdapter{return id==='bosta'?bosta:oto;}
export async function quoteOto(originCity:string,destinationCity:string,currency:string,parcel:Parcel) {
 if(!shippingReady('oto'))return null;
 const data=await post('https://api.tryoto.com/rest/v2/checkOTODeliveryFee',await otoAuthorization(),{
  originCity,destinationCity,currency,weight:parcel.weight,width:parcel.width,length:parcel.length,height:parcel.height,
  packageCount:1,boxes:[{...parcel,boxName:'Product'}]
 });
 const payload=data.data||data;
 const candidates=Array.isArray(payload)?payload:[payload];
 const amounts=candidates.flatMap(value=>{
  if(!value||typeof value!=='object')return [];
  const v=value as Record<string,unknown>;
  const amount=Number(v.deliveryFee??v.price??v.totalPrice);
  return Number.isFinite(amount)&&amount>0&&String(v.currency||currency).toUpperCase()===currency?[Math.round(amount*100)]:[];
 });
 return amounts.length?Math.min(...amounts):null;
}
