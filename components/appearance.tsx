'use client';
import { useEffect, useState } from 'react';
import { SunMoon } from 'lucide-react';
import { useLocale } from './site';
type Mode='system'|'light'|'dark';
export function Appearance() {
 const locale=useLocale(), ar=locale==='ar';
 const [mode,setMode]=useState<Mode>('system');
 useEffect(()=>{
  const saved=localStorage.getItem('tofahat-appearance');
  if(saved && ['system','light','dark'].includes(saved)) queueMicrotask(()=>setMode(saved as Mode));
 },[]);
 useEffect(()=>{
  const media=window.matchMedia('(prefers-color-scheme: dark)');
  function apply(){
   const dark=mode==='dark'||(mode==='system'&&media.matches);
   document.documentElement.dataset.theme=dark?'dark':'light';
  }
  apply();media.addEventListener('change',apply);
  return ()=>{media.removeEventListener('change',apply);};
 },[mode]);
 function change(next:Mode){setMode(next);localStorage.setItem('tofahat-appearance',next);window.dispatchEvent(new Event('tofahat-theme'));}
 const labels:Record<Mode,string>=ar?{system:'حسب النظام',light:'فاتح',dark:'داكن'}:{system:'System',light:'Light',dark:'Dark'};
 return <details className="control-menu">
  <summary className="pill" aria-label={ar?'المظهر':'Appearance'}><SunMoon size={18}/></summary>
  <div className="menu-panel"><strong>{ar?'المظهر':'Appearance'}</strong>
   {(['system','light','dark'] as Mode[]).map(m=><button key={m} aria-pressed={m===mode} onClick={()=>change(m)}>{labels[m]} {m===mode?'✓':''}</button>)}
  </div>
 </details>;
}
