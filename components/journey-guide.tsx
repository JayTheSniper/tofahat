'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowLeft } from 'lucide-react';
import { FomoPose, type FomoScene } from './fomo-pose';
import { useLocale } from './site';
const steps:{scene:FomoScene;href:string;ar:[string,string,string];en:[string,string,string]}[]=[
 {scene:'seated',href:'/',ar:['اكتشف المزادات','تصفح المزادات وراقب السعر والوقت المتبقي.','افتح الحلبة'],en:['Discover auctions','Browse auctions and watch prices and time remaining.','Open the arena']},
 {scene:'inspect',href:'/inspection',ar:['راجع التفاصيل','راجع وصف الجهاز وحالة الفحص قبل تقديم عرضك.','افتح الفحص'],en:['Review details','Review device descriptions and inspection status before offering.','Open inspection']},
 {scene:'walking',href:'/auctions',ar:['تابع العرض','تابع المزاد وتأكد من قيمة عرضك قبل إرساله.','افتح المزادات'],en:['Follow your offer','Follow the auction and check your offer amount before submitting.','Open auctions']},
 {scene:'phone',href:'/wallet',ar:['راجع الدفع','راجع حالة المحفظة وخيارات الدفع المتاحة في حسابك.','افتح المحفظة'],en:['Review payment','Review your wallet and available payment options.','Open wallet']},
 {scene:'seated',href:'/rewards',ar:['تابع المكافآت','راجع نقاطك وروابط الإحالة من صفحة المكافآت.','افتح المكافآت'],en:['Check rewards','Review your points and referral links in Rewards.','Open rewards']}
];
export function JourneyGuide(){
 const ar=useLocale()==='ar';const [index,setIndex]=useState(0);const step=steps[index],copy=ar?step.ar:step.en;
 return <main className="journey-guide">
  <div className="journey-heading"><span className="arena-live"><i/>{ar?'مع فومو':'With Fomo'}</span><h1>{ar?'رحلة الصفقة':'Deal journey'}</h1></div>
  <div className="journey-steps" aria-label={ar?'خطوات الرحلة':'Journey steps'}>{steps.map((s,i)=><button className={'journey-step '+(i===index?'selected':'')} aria-current={i===index?'step':undefined} key={s.href+i} onClick={()=>setIndex(i)}>{i+1}</button>)}</div>
  <section className="journey-scene" key={index}>
   <div className="journey-figure"><FomoPose scene={step.scene}/></div>
   <div><h2>{copy[0]}</h2><p>{copy[1]}</p><Link className="primary" href={step.href}>{copy[2]}</Link></div>
  </section>
  <div className="journey-nav">
   <button className="pill" disabled={index===0} onClick={()=>setIndex(index-1)}>{ar?<ArrowRight size={16}/>:<ArrowLeft size={16}/>} {ar?'السابق':'Previous'}</button>
   <button className="pill" disabled={index===steps.length-1} onClick={()=>setIndex(index+1)}>{ar?'التالي':'Next'} {ar?<ArrowLeft size={16}/>:<ArrowRight size={16}/>}</button>
  </div>
 </main>;
}
