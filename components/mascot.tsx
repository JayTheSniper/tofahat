'use client';
import { CharacterArt } from './brand-art';
import { useState } from 'react';
import { useLocale } from './site';
import { useCharacterPose } from './use-character-pose';

const tips={
 ar:['أهلاً بك! أنا فومو ديل.','قارن تفاصيل الأجهزة قبل تقديم عرض.','راجع حالة الجهاز ونتيجة الفحص قبل الشراء.','شارك الإعلان مع من يبحث عن جهاز.'],
 en:['Welcome! I am Fomo Deal.','Compare device details before making an offer.','Review device condition and inspection results before buying.','Share a listing with someone looking for a device.']
};
export function Mascot(){
 const locale=useLocale(),[index,setIndex]=useState(0);
 const {pose,changePose}=useCharacterPose('home');
 return <div className="mascot-wrap">
  <button className="mascot-button" onClick={()=>{setIndex(index%3+1);changePose();}} aria-label={locale==='ar'?'تفاعل مع فومو ديل':'Interact with Fomo Deal'}>
   <CharacterArt pose={pose}/>
  </button>
  {index>0&&<p className="mascot-tip" role="status">{tips[locale][index]}</p>}
 </div>;
}
