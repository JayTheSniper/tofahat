'use client';
import { Gavel, Megaphone, Tag } from 'lucide-react';
import { listingModes, type ListingMode } from '@/lib/monetization';
import { useLocale } from './site';
export function ListingTierSelector({value,onChange}:{value:ListingMode;onChange:(v:ListingMode)=>void}) {
 const ar=useLocale()==='ar';
 const items={
  deal:{icon:Tag,title:'Deal',text:ar?'سعر ثابت · نشر مجاني':'Fixed price · free listing'},
  fomo_live:{icon:Gavel,title:'FomoDeal Live',text:ar?'سوق فوموديل المباشر · عمولة عند البيع':'Live market · commission on sale'},
  fomo_boost:{icon:Megaphone,title:'FomoDeal Boost',text:ar?'ترويج فوموديل لمدة ٢٤ ساعة · دفع منفصل':'Featured market for 24h · paid promotion'}
 };
 return <fieldset className="listing-tier-selector"><legend>{ar?'طريقة النشر':'Listing mode'}</legend>
  <div>{listingModes.map(mode=>{const {icon:Icon,title,text}=items[mode];return <button type="button" key={mode} aria-pressed={value===mode} onClick={()=>onChange(mode)}>
   <Icon size={20}/><span><strong>{title}</strong><small>{text}</small></span></button>;})}</div>
 </fieldset>;
}
