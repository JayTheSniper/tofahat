'use client';
import Image from 'next/image';
import character from '../public/images/fomodeal-mascot.png';
import { useMascotMotion } from './mascot-motion';

export function BrandLogo(){
 return <span className="brand-art fomo-brand" aria-hidden="true"><span className="brand-symbol"/></span>;
}

// Use the approved bell-holding artwork as a single image. Its identity and
// proportions stay intact; motion is limited to a light whole-character response.
export function CharacterArt({className='',pose='rest'}:{className?:string;pose?:'rest'|'point'}){
 const {event,sequence}=useMascotMotion();
 return <span key={sequence} className={'character-art '+className+(pose==='point'?' character-point':'')+(event?' mascot-react-'+event:'')} aria-hidden="true">
  <Image src={character} alt="" unoptimized/>
 </span>;
}

export function MascotStage({className='',base='square'}:{className?:string;base?:'square'|'round'|'glass'}){
 return <span className={'mascot-stage mascot-base-'+base+' '+className} aria-hidden="true">
  <span className="mascot-plinth"/><CharacterArt/>
 </span>;
}
