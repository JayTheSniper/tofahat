'use client';
import { useMascotMotion } from './mascot-motion';
import { FomoBell } from './fomo-bell';

export function BrandLogo(){
 return <span className="brand-art fomo-brand" aria-hidden="true"><FomoBell size={44}/></span>;
}

// Use the approved bell-holding artwork as a single image. Its identity and
// proportions stay intact; motion is limited to a light whole-character response.
export function CharacterArt({className='',pose='rest'}:{className?:string;pose?:'rest'|'point'}){
 const {event,sequence}=useMascotMotion();
 return <span key={sequence} className={'character-art '+className+(pose==='point'?' character-point':'')+(event?' mascot-react-'+event:'')} aria-hidden="true">
  <FomoBell size={112} mode={event==='win'?'ring':'idle'}/>
 </span>;
}

export function MascotStage({className='',base='square'}:{className?:string;base?:'square'|'round'|'glass'}){
 return <span className={'mascot-stage mascot-base-'+base+' '+className} aria-hidden="true">
  <span className="mascot-plinth"/><CharacterArt/>
 </span>;
}
