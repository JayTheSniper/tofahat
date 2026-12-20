'use client';
import { DeviceIllustration } from './device-illustration';
export function LotArt({title,category}:{title:string;category:string}){
 if(category==='cars'||/mercedes|bmw|car|سيار/i.test(title))return <svg viewBox="0 0 180 120" className="lot-illustration" role="img" aria-label="Car illustration">
  <defs><linearGradient id="car-body" x2=".2" y2="1"><stop stopColor="#d8e0e5"/><stop offset=".45" stopColor="#8795a0"/><stop offset=".7" stopColor="#56636d"/><stop offset="1" stopColor="#a8b3bc"/></linearGradient></defs>
  <ellipse cx="91" cy="95" rx="76" ry="7" fill="#243b32" opacity=".15"/>
  <path d="M14 71 30 61 53 40 Q79 30 112 42 L136 61 160 68 Q172 73 168 86 L15 86Z" fill="url(#car-body)" stroke="#687680" strokeWidth="2"/>
  <path d="m47 59 18-17q23-5 44 4l17 14z" fill="#253b49"/><path d="m88 40 2 20" stroke="#a5b1bb" strokeWidth="3"/>
  {[43,137].map(x=><g key={x}><circle cx={x} cy="84" r="15" fill="#20272d"/><circle cx={x} cy="84" r="8" fill="#b1bdc7"/></g>)}
  <path d="m151 70 13 3-1 5-12-2" fill="#e7f6fb"/>
 </svg>;
 return <DeviceIllustration model={title}/>;
}
