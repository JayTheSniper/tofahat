'use client';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { ringBell, vibrateForBell } from '@/lib/bell-sound';

export function FomoBell({mode='idle',size=48,className='',label}:{mode?:'idle'|'loading'|'countdown'|'ring';size?:number;className?:string;label?:string}) {
 const [count,setCount]=useState<number|null>(mode==='countdown'?3:null);
 useEffect(()=>{
  if(mode!=='countdown')return;
  const timers=[window.setTimeout(()=>setCount(2),800),window.setTimeout(()=>setCount(1),1600),window.setTimeout(()=>setCount(null),2400)];
  return()=>timers.forEach(window.clearTimeout);
 },[mode]);
 useEffect(()=>{if(mode==='ring'){ringBell('cling');vibrateForBell();}},[mode]);
 return <span className={`fomo-bell fomo-bell-${mode} ${className}`} style={{width:size,height:size}} role={label?'img':undefined} aria-label={label} aria-live={mode==='countdown'?'polite':undefined}>
  <Image className="fomo-bell-image bell-light-ring" src="/brand/fomodeal-bell-white.png" alt="" fill sizes={`${size}px`} priority unoptimized/>
  <Image className="fomo-bell-image bell-dark-ring" src="/brand/fomodeal-bell.png" alt="" fill sizes={`${size}px`} priority unoptimized/>
  {count!==null&&<strong className="fomo-bell-count">{count}</strong>}
 </span>;
}

export function BellEntrySplash(){
 const [visible,setVisible]=useState(false),[sound,setSound]=useState(false);
 useEffect(()=>{if(sessionStorage.getItem('fomo-entry-seen'))return;sessionStorage.setItem('fomo-entry-seen','1');const frame=window.requestAnimationFrame(()=>setVisible(true));const timer=window.setTimeout(()=>setVisible(false),2500);return()=>{window.cancelAnimationFrame(frame);window.clearTimeout(timer);};},[]);
 if(!visible)return null;
 return <div className="bell-entry-splash" role="status"><FomoBell mode="countdown" size={minBellSize()} label="FomoDeal"/><button type="button" className="pill" onClick={()=>{const next=!sound;setSound(next);if(next)ringBell('ting');}} aria-pressed={sound}>{sound?'Sound on':'Enable sound'}</button></div>;
}
function minBellSize(){return typeof window==='undefined'?180:Math.min(220,Math.max(120,window.innerWidth*.42));}
