'use client';
import { useEffect, useState } from 'react';
import { SunMoon } from 'lucide-react';
import { useLocale } from './site';
type Mode='system'|'auto'|'light'|'dark';
export function Appearance() {
 const locale=useLocale(), ar=locale==='ar';
 const [mode,setMode]=useState<Mode>('system');
 useEffect(()=>{
  const saved=localStorage.getItem('tofahat-appearance');
  if(saved && ['system','auto','light','dark'].includes(saved)) queueMicrotask(()=>setMode(saved as Mode));
 },[]);
 useEffect(()=>{
  const media=window.matchMedia('(prefers-color-scheme: dark)');
  function apply(){
   const hour=new Date().getHours();
   const dark=mode==='dark'||(mode==='system'&&media.matches)||(mode==='auto'&&(hour<7||hour>=19));
   document.documentElement.dataset.theme=dark?'dark':'light';
  }
  apply();media.addEventListener('change',apply);
  const timer=window.setInterval(apply,60000);
  return ()=>{media.removeEventListener('change',apply);window.clearInterval(timer);};
 },[mode]);
 function change(next:Mode){setMode(next);localStorage.setItem('tofahat-appearance',next);window.dispatchEvent(new Event('tofahat-theme'));}
 const labels:Record<Mode,string>=ar?{system:'حسب النظام',auto:'حسب الوقت',light:'فاتح',dark:'داكن'}:{system:'System',auto:'Time of day',light:'Light',dark:'Dark'};
 return <details className="control-menu">
  <summary className="pill" aria-label={ar?'المظهر':'Appearance'}><SunMoon size={18}/></summary>
  <div className="menu-panel"><strong>{ar?'المظهر':'Appearance'}</strong>
   {(['system','auto','light','dark'] as Mode[]).map(m=><button key={m} aria-pressed={m===mode} onClick={()=>change(m)}>{labels[m]} {m===mode?'✓':''}</button>)}
  </div>
 </details>;
}
