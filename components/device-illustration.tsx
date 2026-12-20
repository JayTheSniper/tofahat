'use client';
import { useId } from 'react';
import { useLocale } from './site';

// Local illustrations keep unreviewed external images out of the public interface.
export function DeviceIllustration({model}:{model:string}){
 const id=useId().replace(/[^a-zA-Z0-9]/g,''),ar=useLocale()==='ar';
 const type=/airpods|earbuds/i.test(model)?'buds':/macbook|laptop/i.test(model)?'laptop':/ipad|tablet/i.test(model)?'tablet':'phone';
 const pro=/pro|max/i.test(model);
 const metal='url(#'+id+'metal)',screen='url(#'+id+'screen)',lens='url(#'+id+'lens)';
 return <svg viewBox="0 0 160 150" role="img" aria-label={ar?'رسم توضيحي للجهاز':'Device illustration'} className="device-illustration">
  <defs>
   <linearGradient id={id+'metal'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#e4e8ec"/><stop offset=".42" stopColor="#9ca8b4"/><stop offset=".7" stopColor="#596776"/><stop offset="1" stopColor="#c1cbd4"/></linearGradient>
   <linearGradient id={id+'screen'} x1="0" y1="1" x2="1" y2="0"><stop stopColor="#08273c"/><stop offset=".45" stopColor="#287c92"/><stop offset=".7" stopColor="#8ad8ca"/><stop offset="1" stopColor="#273a68"/></linearGradient>
   <radialGradient id={id+'lens'}><stop stopColor="#426782"/><stop offset=".42" stopColor="#102534"/><stop offset=".75" stopColor="#17212b"/><stop offset="1" stopColor="#8495a5"/></radialGradient>
  </defs>
  <ellipse cx="80" cy="137" rx="56" ry="6" fill="#172c38" opacity=".16"/>
  {type==='phone'?<>
   <g transform="rotate(-9 57 76)">
    <rect x="24" y="13" width="65" height="119" rx="12" fill={metal} stroke="#667381" strokeWidth="2"/>
    <rect x="29" y="19" width={pro?32:20} height={pro?34:29} rx="7" fill="#8898a7" stroke="#c5d0d8"/>
    {(pro?[[38,28],[51,35],[38,44]]:[[37,27],[37,40]]).map(([x,y],i)=><circle key={i} cx={x} cy={y} r="6" fill={lens} stroke="#344552" strokeWidth="1.5"/>)}
   </g>
   <g transform="rotate(7 104 78)">
    <rect x="74" y="17" width="62" height="119" rx="12" fill="#222b35" stroke={metal} strokeWidth="2"/>
    <rect x="78" y="21" width="54" height="110" rx="9" fill={screen}/>
    <path d="M79 96 Q110 78 131 39 L131 65 Q111 103 79 117Z" fill="#a0e1d0" opacity=".35"/>
    <rect x="93" y="25" width="24" height="6" rx="3" fill="#101820"/>
   </g>
  </>:type==='tablet'?<>
   <rect x="24" y="20" width="112" height="110" rx="10" fill={metal} stroke="#53616e" strokeWidth="2"/>
   <rect x="30" y="26" width="100" height="98" rx="6" fill="#202c36"/>
   <rect x="34" y="30" width="92" height="90" rx="4" fill={screen}/>
  </>:type==='laptop'?<>
   <rect x="27" y="28" width="106" height="77" rx="6" fill={metal} stroke="#53616e" strokeWidth="2"/>
   <rect x="32" y="33" width="96" height="66" rx="3" fill={screen}/>
   <path d="M27 105 H133 L148 119 Q80 130 12 119Z" fill={metal} stroke="#53616e"/>
   <path d="M58 110 H102 L108 115 H52Z" fill="#71808d"/>
  </>:<>
   <rect x="30" y="71" width="100" height="59" rx="20" fill="#f4f7fa" stroke="#a7b2bc" strokeWidth="2"/>
   <path d="M31 90 Q80 97 129 90" fill="none" stroke="#b0bac4"/>
   {[54,106].map((x,i)=><g key={x} transform={'rotate('+(i?12:-12)+' '+x+' 51)'}><rect x={x-5} y="36" width="11" height="35" rx="5" fill="#e6ebef" stroke="#aab6c0"/><ellipse cx={x} cy="35" rx="12" ry="14" fill="#f5f8fa" stroke="#aab6c0"/><ellipse cx={x-3} cy="33" rx="4" ry="6" fill="#687985"/></g>)}
  </>}
 </svg>;
}
