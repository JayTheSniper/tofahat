'use client';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { Headphones, PackageCheck, Smartphone } from 'lucide-react';
import type { MarketCategory } from '@/lib/market-categories';

export function ProductAngleViewer({title,category,images=[]}:{title:string;category:MarketCategory;images?:string[]}){
 const [angle,setAngle]=useState(0),start=useRef<{x:number;angle:number}|null>(null);
 const uniqueImages=images.filter(Boolean),multiple=uniqueImages.length>1;
 const index=multiple?Math.round((angle/359)*(uniqueImages.length-1)):0;
 const glyph=category==='audio'?<Headphones size={118} strokeWidth={1.15}/>:category==='computers'||category==='gaming'?<PackageCheck size={118} strokeWidth={1.15}/>:<Smartphone size={118} strokeWidth={1.15}/>;
 function move(x:number){if(!start.current)return;const delta=x-start.current.x;setAngle((start.current.angle+delta*1.7+3600)%360);}
 return <section className="product-angle" aria-label="معاينة المنتج">
  <div className="product-angle-scene" onPointerDown={event=>{start.current={x:event.clientX,angle};event.currentTarget.setPointerCapture(event.pointerId);}} onPointerMove={event=>move(event.clientX)} onPointerUp={event=>{move(event.clientX);start.current=null;}} onPointerCancel={()=>{start.current=null;}}>
   <div className="product-angle-object" style={{transform:`perspective(900px) rotateY(${angle}deg)`}}>
    {uniqueImages.length?<Image src={uniqueImages[index]||uniqueImages[0]} alt={title} fill sizes="(max-width: 700px) 92vw, 700px" unoptimized draggable={false}/>:glyph}
   </div>
   <span className="product-angle-hint">اسحب لتدوير المعاينة</span>
  </div>
  <label className="product-angle-control"><span>زاوية العرض</span><input type="range" min="0" max="359" value={Math.round(angle)} onChange={event=>setAngle(Number(event.target.value))} aria-label="تغيير زاوية عرض المنتج"/></label>
 </section>;
}
