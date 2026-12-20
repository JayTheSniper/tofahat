import Image from 'next/image';
import character from '../public/fomodeal-original-character.webp';
import lockup from '../public/fomodeal-original-lockup.webp';

export function BrandLogo(){
 return <span className="brand-art fomo-brand" aria-hidden="true">
  <Image className="fomo-original-lockup" src={lockup} alt="" width={1445} height={730} priority unoptimized/>
 </span>;
}

export function CharacterArt({className='',pose='rest'}:{className?:string;pose?:'rest'|'point'}){
 return <span key={pose} className={'character-art '+className+(pose==='point'?' character-point':'')} aria-hidden="true">
  <Image src={character} alt="" width={744} height={744} unoptimized/>
 </span>;
}
