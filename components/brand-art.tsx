'use client';
import { useId } from 'react';
import character from '../public/fomodeal-original-character.webp';
import { useMascotMotion } from './mascot-motion';

export function BrandLogo(){
 return <span className="brand-art fomo-brand" aria-hidden="true"><span className="brand-symbol"/></span>;
}

// The moving parts are clipped from the approved artwork. The source remains unchanged.
export function CharacterArt({className='',pose='rest'}:{className?:string;pose?:'rest'|'point'}){
 const id=useId().replace(/[^a-zA-Z0-9_-]/g,''),{event,sequence}=useMascotMotion();
 const clips={
  body:'M0 0H744V744H0Z M0 0H253V270L279 305 255 365 214 408 165 436 0 450Z M503 275L744 245V389L497 375 478 348Z M184 603L299 590 282 744H132Z M366 591L502 590 536 744H351Z',
  leftArm:'M0 0H262V276L292 307 266 372 229 414 175 444 0 456Z',
  rightArm:'M479 261L744 233V397L486 384 461 344Z',
  leftLeg:'M177 582L310 576 300 630 292 744H125Z',
  rightLeg:'M357 573L507 570 548 744H342Z'
 };
 const pic=<image href={character.src} x="0" y="0" width="744" height="744"/>;
 const clip=(part:keyof typeof clips)=>'url(#'+id+'-'+part+')';
 return <span key={sequence} className={'character-art '+className+(pose==='point'?' character-point':'')+(event?' mascot-react-'+event:'')} aria-hidden="true">
  <svg className="mascot-svg" viewBox="0 0 744 744" focusable="false">
   <defs>{Object.entries(clips).map(([name,path])=><clipPath id={id+'-'+name} key={name}>
    <path d={path} clipRule="evenodd" fillRule="evenodd"/>
   </clipPath>)}</defs>
   <g className="mascot-flat">{pic}</g>
   <g className="mascot-parts">
    <g className="mascot-part mascot-leg-left" clipPath={clip('leftLeg')}>{pic}</g>
    <g className="mascot-part mascot-leg-right" clipPath={clip('rightLeg')}>{pic}</g>
    <g className="mascot-part mascot-arm-left" clipPath={clip('leftArm')}>{pic}</g>
    <g className="mascot-part mascot-arm-right" clipPath={clip('rightArm')}>{pic}</g>
    <g clipPath={clip('body')}>{pic}</g>
   </g>
  </svg>
 </span>;
}
export function MascotStage({className='',base='square'}:{className?:string;base?:'square'|'round'|'glass'}){
 return <span className={'mascot-stage mascot-base-'+base+' '+className} aria-hidden="true">
  <span className="mascot-plinth"/><CharacterArt/>
 </span>;
}
