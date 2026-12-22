/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { MASCOT_EVENT, type MascotEvent } from '@/lib/mascot-events';

type Motion={event:MascotEvent|null;sequence:number;sound:boolean;toggleSound:()=>void};
const Context=createContext<Motion>({event:null,sequence:0,sound:false,toggleSound:()=>{}});
export const useMascotMotion=()=>useContext(Context);

function chime(ctx:AudioContext,event:MascotEvent){
 const notes=event==='win'?[660,880,1100]:event==='end'?[784,588]:event==='start'?[587,784]:event==='countdown'?[1047]:[784,1047];
 const start=ctx.currentTime+.015;
 notes.forEach((frequency,i)=>{
  [1,2.01,3.98].forEach((partial,j)=>{
   const oscillator=ctx.createOscillator(),gain=ctx.createGain(),t=start+i*.105;
   oscillator.type='sine';oscillator.frequency.value=frequency*partial;
   gain.gain.setValueAtTime(.0001,t);
   gain.gain.exponentialRampToValueAtTime([.095,.038,.017][j],t+.008);
   gain.gain.exponentialRampToValueAtTime(.0001,t+.65-j*.12);
   oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start(t);oscillator.stop(t+.68);
   oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
  });
 });
}
export function MascotProvider({children}:{children:React.ReactNode}){
 const [event,setEvent]=useState<MascotEvent|null>(null),[sequence,setSequence]=useState(0),[sound,setSound]=useState(false);
 const audio=useRef<AudioContext|null>(null),enabled=useRef(false),timer=useRef<number|undefined>(undefined);
 const chosen=useRef(false);
 const enableSound=useCallback((ring:boolean)=>{
  try{
   if(!('AudioContext' in window))return;
   const ctx=audio.current||new AudioContext();audio.current=ctx;
   enabled.current=true;setSound(true);
   void ctx.resume().then(()=>{if(ring&&enabled.current)chime(ctx,'start');})
    .catch(()=>{enabled.current=false;setSound(false);});
  }catch{enabled.current=false;setSound(false);}
 },[]);
 function toggleSound(){
  chosen.current=true;
  if(enabled.current){enabled.current=false;setSound(false);return;}
  enableSound(true);
 }
 useEffect(()=>{
  function unlock(e:Event){
   if(e.target instanceof Element&&e.target.closest('[data-bell-toggle]'))return;
   if(!chosen.current&&!enabled.current)enableSound(false);
   remove();
  }
  function remove(){
   document.removeEventListener('pointerup',unlock);
   document.removeEventListener('touchend',unlock);
   document.removeEventListener('keydown',unlock);
  }
  document.addEventListener('pointerup',unlock,{passive:true});
  document.addEventListener('touchend',unlock,{passive:true});
  document.addEventListener('keydown',unlock);
  return remove;
 },[enableSound]);
 useEffect(()=>{
  function handle(e:Event){
   const next=(e as CustomEvent<MascotEvent>).detail;
   if(!['start','bid','overtime','end','win','ring','countdown'].includes(next))return;
   setEvent(next);setSequence(n=>n+1);
   if(enabled.current&&audio.current){
    const ctx=audio.current;
    if(ctx.state==='running')chime(ctx,next);
   }
   clearTimeout(timer.current);timer.current=window.setTimeout(()=>setEvent(null),3400);
  }
  window.addEventListener(MASCOT_EVENT,handle);
  return ()=>{window.removeEventListener(MASCOT_EVENT,handle);clearTimeout(timer.current);};
 },[]);
 useEffect(()=>()=>{if(audio.current)void audio.current.close();},[]);
 return <Context.Provider value={{event,sequence,sound,toggleSound}}>{children}</Context.Provider>;
}
export function MascotSoundToggle({ar}:{ar:boolean}){
 const {sound,toggleSound}=useMascotMotion();
 return <button type="button" className="mascot-sound pill" data-bell-toggle aria-pressed={sound} onClick={toggleSound}>
  {sound?<Bell size={15}/>:<BellOff size={15}/>} {sound?(ar?'صوت الجرس مفعّل':'Bell sound on'):(ar?'فعّل صوت الجرس':'Enable bell sound')}
 </button>;
}
export function MascotCaption({ar}:{ar:boolean}){
 const {event,sequence}=useMascotMotion();
 if(!event)return null;
 const labels:Record<MascotEvent,[string,string]>={
  start:['بدأ المزاد! 🔔','The auction is live! 🔔'],bid:['🔥 عاش! المزايدة ولعت!','🔥 The bidding is heating up!'],
  overtime:['⚡ زودنا 5 ثوانٍ!','⚡ 5 seconds added!'],end:['انتهت الجولة 🔔','Round ended 🔔'],
  win:['مبروك الفوز! 🎉','Congratulations! 🎉'],ring:['رن الجرس! 🔔','Bell ringing! 🔔'],
  countdown:['العدّ التنازلي!','Final countdown!']
 };
 return <p key={sequence} className="mascot-caption" role="status">{labels[event][ar?0:1]}</p>;
}
