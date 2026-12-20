/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
'use client';
import { useId } from 'react';

// Illustrations are used only when a listing has no product photograph.
export function StageProductArt({title,category}:{title:string;category:string}){
 const id=useId().replace(/:/g,'');
 const metal='url(#'+id+'metal)',screen='url(#'+id+'screen)';
 return <svg viewBox="0 0 240 170" className="lot-illustration" role="img" aria-label={title}>
  <defs>
   <linearGradient id={id+'metal'} x2=".8" y2="1"><stop stopColor="#fff"/><stop offset=".45" stopColor="#aab6c2"/><stop offset=".7" stopColor="#64717e"/><stop offset="1" stopColor="#dbe3eb"/></linearGradient>
   <linearGradient id={id+'screen'} x2="1" y2="1"><stop stopColor="#85ffd2"/><stop offset=".48" stopColor="#287d88"/><stop offset="1" stopColor="#102b45"/></linearGradient>
  </defs>
  <ellipse cx="120" cy="148" rx="92" ry="8" fill="#071a13" opacity=".28"/>
  {category==='gaming'?<>
   <path d="M81 16 Q112 24 137 14 L143 132 Q114 143 84 133Z" fill="#29313c"/>
   <path d="M75 10 Q88 15 93 30 L88 132 Q75 143 65 140 Q78 74 75 10Z" fill={metal}/>
   <path d="M139 10 Q154 15 160 30 L155 133 Q143 141 134 137 Q146 70 139 10Z" fill={metal}/>
   <path d="M95 30 L133 25 134 32 95 37Z" fill="#0ecda3"/>
   <path d="M114 105 Q120 95 131 103 L149 110 Q158 107 167 111 L184 103 Q196 100 200 116 L207 140 Q206 151 194 147 L175 136 Q157 141 140 136 L122 148 Q111 150 109 140Z" fill={metal} stroke="#65727d" strokeWidth="2"/>
   <path d="M124 117h15m-7-7v15" stroke="#303a43" strokeWidth="4" strokeLinecap="round"/>
   {[0,1,2,3].map((n)=><circle key={n} cx={186+[0,5,10,5][n]} cy={117+[0,-5,0,5][n]} r="2.5" fill="#303a43"/>)}
   <circle cx="148" cy="130" r="4" fill="#46515b"/><circle cx="169" cy="130" r="4" fill="#46515b"/>
  </>:category==='audio'?<>
   <rect x="65" y="85" width="110" height="56" rx="23" fill={metal}/>
   <path d="M67 105q52 11 106 0" fill="none" stroke="#81919c" strokeWidth="2"/>
   <circle cx="120" cy="116" r="2" fill="#00c853"/>
   {[94,146].map((x,i)=><g key={x} transform={'translate('+x+' 48) rotate('+(i?16:-16)+')'}>
    <rect x="-7" y="1" width="14" height="35" rx="7" fill={metal}/>
    <ellipse cx="0" cy="-1" rx="16" ry="13" fill={metal}/><ellipse cx={i?7:-7} cy="-2" rx="5" ry="7" fill="#35434d"/>
   </g>)}
  </>: /watch|ساعة/i.test(title)?<>
   <path d="M97 21 105 8 Q120 2 134 8 L143 24 140 54 143 104 134 130 Q119 137 105 130 L97 105 100 54Z" fill={metal} stroke="#687680" strokeWidth="2"/>
   <rect x="68" y="42" width="104" height="76" rx="25" fill={metal} stroke="#65727d" strokeWidth="3"/>
   <rect x="75" y="49" width="90" height="62" rx="19" fill="#101b20" stroke="#202d32" strokeWidth="2"/>
   <circle cx="120" cy="80" r="23" fill={screen} opacity=".92"/>
   <path d="M119 62v18l12 7" stroke="#d8fff0" strokeWidth="3" strokeLinecap="round" fill="none"/>
   <circle cx="174" cy="81" r="5" fill="#e35b3d"/>
  </>: /ipad|tablet/i.test(title)?<>
   <rect x="67" y="12" width="106" height="133" rx="12" fill={metal}/>
   <rect x="72" y="17" width="96" height="123" rx="8" fill={screen}/>
   <path d="M74 113Q128 76 166 42" stroke="#a3ffe2" strokeWidth="13" opacity=".25" fill="none"/>
  </>:<>
   <rect x="42" y="19" width="156" height="105" rx="9" fill={metal}/>
   <rect x="48" y="25" width="144" height="92" rx="5" fill={screen}/>
   <path d="M50 103Q113 37 190 52" stroke="#b0ffdb" strokeWidth="16" opacity=".22" fill="none"/>
   <path d="M42 122h156l19 15q-4 7-16 7H39q-12 0-16-7Z" fill={metal}/>
   <path d="M101 123h38l5 6h-48Z" fill="#667581"/>
  </>}
 </svg>;
}
