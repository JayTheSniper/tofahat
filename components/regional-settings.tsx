'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Globe2, X } from 'lucide-react';
import { regions, validRegion, type Region, type RegionSelection } from '@/lib/regions';

const Context=createContext<{selection:RegionSelection;open:()=>void}>({selection:null,open:()=>{}});
export const useRegion=()=>useContext(Context).selection;
export function RegionalProvider({children,ar}:{children:React.ReactNode;ar:boolean}){
 const [selection,setSelection]=useState<RegionSelection>(null);
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  try{const saved=validRegion(JSON.parse(localStorage.getItem('fomodeal-region')||'null'));
   if(saved){queueMicrotask(()=>setSelection(saved));return;}
   const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
   const inferred:RegionSelection=zone==='Africa/Cairo'?{region:'EG',city:''}:
    ['Asia/Riyadh','Asia/Jeddah','Asia/Dammam'].includes(zone)?{region:'SA',city:''}:null;
   if(inferred){queueMicrotask(()=>setSelection(inferred));localStorage.setItem('fomodeal-region',JSON.stringify(inferred));}
  }catch{}
 },[]);
 function select(next:RegionSelection){
  setSelection(next);
  try{localStorage.setItem('fomodeal-region',JSON.stringify(next));}catch{}
 }
 const locale=ar?'ar':'en';
 return <Context.Provider value={{selection,open:()=>dialog.current?.showModal()}}>
  {children}
  <dialog className="action-sheet region-sheet" ref={dialog} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
   <div className="sheet-inner">
    <div className="sheet-header"><strong>{ar?'المنطقة والعملة':'Region and currency'}</strong>
     <button className="pill" onClick={()=>dialog.current?.close()} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button></div>
    <div className="market-chips">
     <button className={'pill '+(!selection?'selected':'')} onClick={()=>select(null)}>{ar?'كل المناطق':'All regions'}</button>
     {(Object.keys(regions) as Region[]).map(r=><button key={r} className={'pill '+(selection?.region===r?'selected':'')}
      onClick={()=>select({region:r,city:''})}>{r==='EG'?'🇪🇬':'🇸🇦'} {regions[r].name[locale]} · {regions[r].currency}</button>)}
    </div>
    {selection&&<>
     <div className="market-chips">
      <button className={'pill '+(!selection.city?'selected':'')} onClick={()=>select({...selection,city:''})}>{ar?'كل المدن':'All cities'}</button>
      {regions[selection.region].cities.map(c=><button key={c.en} className={'pill '+(selection.city===c.en?'selected':'')}
       onClick={()=>select({...selection,city:c.en})}>{c[locale]}</button>)}
     </div>
     <p>{ar?'وسائل دفع شائعة محلياً':'Common local payment methods'} · {regions[selection.region].payments.join(' / ')}</p>
    </>}
    <p className="muted">{ar?'الاختيار يفلتر المزادات حسب المدينة. تُعرض الأسعار بعملة الإعلان، دون تحويل تلقائي.':'Selection filters auctions by city. Prices retain their listing currency without automatic conversion.'}</p>
    <button className="primary" onClick={()=>dialog.current?.close()}>{ar?'تم':'Done'}</button>
   </div>
  </dialog>
 </Context.Provider>;
}
export function RegionalTrigger({ar}:{ar:boolean}){
 const {selection,open}=useContext(Context);
 const locale=ar?'ar':'en';
 const city=selection?.city&&regions[selection.region].cities.find(c=>c.en===selection.city);
 return <button className="pill region-trigger" type="button" onClick={open}
   aria-label={ar?'اختيار المنطقة والعملة':'Choose region and currency'}>
   <Globe2 size={17}/> {selection?(city?city[locale]:regions[selection.region].name[locale])+' · '+regions[selection.region].currency:(ar?'المنطقة':'Region')}
  </button>;
}
