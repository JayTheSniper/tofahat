'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Globe2, X } from 'lucide-react';
import { regions, validRegion, regionFromCoordinates, type Region, type RegionSelection } from '@/lib/regions';

const Context=createContext<{selection:RegionSelection;open:()=>void}>({selection:null,open:()=>{}});
export const useRegion=()=>useContext(Context).selection;
export const useRegionControls=()=>useContext(Context);
export function RegionalProvider({children,ar}:{children:React.ReactNode;ar:boolean}){
 const [selection,setSelection]=useState<RegionSelection>({region:'EG',city:''});
 const dialog=useRef<HTMLDialogElement>(null),manualSelection=useRef(false),locationSelection=useRef<RegionSelection>(null);
 useEffect(()=>{
  let active=true;
  try{const stored=localStorage.getItem('fomodeal-region');
   if(stored!==null){const saved=validRegion(JSON.parse(stored));queueMicrotask(()=>setSelection(saved||{region:'EG',city:''}));return;}
   const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
   const inferred:RegionSelection=zone==='Africa/Cairo'?{region:'EG',city:''}:
    ['Asia/Riyadh','Asia/Jeddah','Asia/Dammam'].includes(zone)?{region:'SA',city:''}:
    zone==='Asia/Dubai'?{region:'AE',city:''}:null;
   // Request coordinates only when the browser has already granted permission.
   if(navigator.permissions&&navigator.geolocation){
    void navigator.permissions.query({name:'geolocation'}).then(permission=>{
     if(!active||permission.state!=='granted')return;
     navigator.geolocation.getCurrentPosition(position=>{
      const match=regionFromCoordinates(position.coords.latitude,position.coords.longitude);
      if(active&&!manualSelection.current&&match&&position.coords.accuracy<=25000){
       locationSelection.current=match;setSelection(match);
      }
     },()=>{},{maximumAge:300000,timeout:5000,enableHighAccuracy:false});
    }).catch(()=>{});
   }
   void fetch('/api/region',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{
    if(active&&!manualSelection.current&&!locationSelection.current)setSelection(validRegion(data?.selection)||inferred||{region:'EG',city:''});
   }).catch(()=>{if(active&&!manualSelection.current&&!locationSelection.current)setSelection(inferred||{region:'EG',city:''});});
  }catch{}
  return ()=>{active=false;};
 },[]);
 function select(next:RegionSelection){
  manualSelection.current=true;setSelection(next);
  try{localStorage.setItem('fomodeal-region',JSON.stringify(next));}catch{}
 }
 const locale=ar?'ar':'en';
 useEffect(()=>{const open=()=>dialog.current?.showModal();window.addEventListener('fomodeal-open-region',open);return()=>window.removeEventListener('fomodeal-open-region',open);},[]);
 return <Context.Provider value={{selection,open:()=>dialog.current?.showModal()}}>
  {children}
  <dialog className="action-sheet region-sheet" ref={dialog} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
   <div className="sheet-inner">
    <div className="sheet-header"><strong>{ar?'المنطقة والعملة':'Region and currency'}</strong>
     <button className="pill" onClick={()=>dialog.current?.close()} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button></div>
    <div className="market-chips">
     <button className={'pill '+(!selection?'selected':'')} onClick={()=>select(null)}>{ar?'كل المناطق':'All regions'}</button>
     {(Object.keys(regions) as Region[]).map(r=><button key={r} className={'pill '+(selection?.region===r?'selected':'')}
      onClick={()=>select({region:r,city:''})}>{r==='EG'?'🇪🇬':r==='SA'?'🇸🇦':r==='AE'?'🇦🇪':'🇺🇸'} {regions[r].name[locale]} · {regions[r].currency}</button>)}
    </div>
    {selection&&<>
     <div className="market-chips">
      <button className={'pill '+(!selection.city?'selected':'')} onClick={()=>select({...selection,city:''})}>{ar?'كل المدن':'All cities'}</button>
      {regions[selection.region].cities.map(c=><button key={c.en} className={'pill '+(selection.city===c.en?'selected':'')}
       onClick={()=>select({...selection,city:c.en})}>{c[locale]}</button>)}
     </div>
     <p>{ar?'وسائل دفع شائعة محلياً':'Common local payment methods'} · {regions[selection.region].payments.join(' / ')}</p>
    </>}
    <p className="muted">{ar?'الاختيار يفلتر الأسواق حسب المدينة. تُعرض الأسعار بعملة الإعلان، دون تحويل تلقائي.':'Selection filters markets by city. Prices retain their listing currency without automatic conversion.'}</p>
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
