'use client';
import { CharacterArt } from './brand-art';
import { useState } from 'react';
import { useLocale } from './site';
const tips={
 ar:['مرحباً بك في تفاحات!','قارن تفاصيل الأجهزة قبل تقديم عرض.','راجع حالة الجهاز ونتيجة الفحص قبل الشراء.','شارك الإعلان مع من يبحث عن جهاز.'],
 en:['Welcome to Tofahat!','Compare device details before making an offer.','Review device condition and inspection results before buying.','Share a listing with someone looking for a device.']
};
export function Mascot(){
 const locale=useLocale(),[index,setIndex]=useState(0);
 return <div className="mascot-wrap">
  <button className="mascot-button" onClick={()=>setIndex((index+1)%tips[locale].length)} aria-label={locale==='ar'?'تفاعل مع شخصية تفاحات':'Interact with Tofahat character'}>
   <CharacterArt pose={index%3===2?'seated':index%3===1?'point':'rest'}/>
  </button>
  {index>0&&<p className="mascot-tip" role="status">{tips[locale][index]}</p>}
 </div>;
}
