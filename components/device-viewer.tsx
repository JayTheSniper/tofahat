'use client';
import { useRef, useState } from 'react';
import { useLocale } from './site';
import { DeviceIllustration } from './device-illustration';
import { deviceSpec } from '@/lib/device-specs';
export function DeviceViewer({model}:{model:string}){
 const ar=useLocale()==='ar',ref=useRef<HTMLDialogElement>(null),spec=deviceSpec(model);
 const [angle,setAngle]=useState(0),[playing,setPlaying]=useState(false);
 function close(){ref.current?.close();setPlaying(false);setAngle(0);}
 return <>
  <button className="secondary" onClick={()=>ref.current?.showModal()}>{ar?'استكشف الجهاز':'Explore device'}</button>
  <dialog className="device-dialog" ref={ref} onClose={()=>{setPlaying(false);setAngle(0);}}>
   <div className="header"><h2>{model}</h2><button className="pill" onClick={close}>{ar?'إغلاق':'Close'}</button></div>
   {spec?<>
    <div className="device-stage">
     <div className={'device-turntable'+(playing?' playing':'')} style={{
       width:Math.round(218*spec.width/spec.height),transform:'rotateY('+angle+'deg)',
       '--depth':Math.max(5,218*spec.depth/spec.height)+'px'
     } as React.CSSProperties}>
      <div className="device-face device-front"><div className="device-screen"/><i className={model.includes('13')||model.includes('14')&&!spec.pro?'device-notch':'device-island'}/></div>
      <div className="device-face device-back"><div className={'device-cameras'+(spec.pro?' pro':'')}>{Array.from({length:spec.pro?3:2},(_,i)=><i key={i}/>)}</div></div>
     </div>
    </div>
    <div className="viewer-controls">
     <button className="secondary" onClick={()=>setPlaying(!playing)}>{playing?(ar?'إيقاف':'Pause'):(ar?'تشغيل الدوران':'Play rotation')}</button>
     <button className="pill" onClick={()=>{setPlaying(false);setAngle(0);}}>{ar?'الأمام':'Front'}</button>
     <button className="pill" onClick={()=>{setPlaying(false);setAngle(180);}}>{ar?'الخلف':'Back'}</button>
    </div>
    <label className="viewer-range">{ar?'زاوية العرض':'View angle'} <input type="range" min="0" max="360" value={angle} onChange={e=>{setPlaying(false);setAngle(Number(e.target.value));}}/></label>
    <p>{ar?'الارتفاع':'Height'} {spec.height} mm · {ar?'العرض':'Width'} {spec.width} mm · {ar?'السماكة':'Depth'} {spec.depth} mm</p>
    <a className="muted" href={spec.source} target="_blank" rel="noopener noreferrer">{ar?'مواصفات Apple':'Apple specifications'}</a>
   </>:<div className="device-stage"><DeviceIllustration model={model}/></div>}
   <p className="muted">{ar?'التمثيل توضيحي. الأبعاد المذكورة من مواصفات الشركة.':'Illustrative rendering. Listed dimensions follow manufacturer specifications.'}</p>
  </dialog>
 </>;
}
