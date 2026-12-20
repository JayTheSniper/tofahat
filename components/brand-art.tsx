import Image from 'next/image';

export function BrandLogo(){
 return <span className="brand-art fomo-brand" aria-hidden="true">
  <Image src="/fomodeal-mark.webp" alt="" width={116} height={146} priority unoptimized/>
  <span className="fomo-lockup"><b dir="rtl">فومو</b><small dir="ltr">FOMODEAL</small></span>
 </span>;
}

export function CharacterArt({className='',pose='rest'}:{className?:string;pose?:'rest'|'point'}){
 return <span key={pose} className={'character-art '+className+(pose==='point'?' character-point':'')} aria-hidden="true">
  <Image src="/fomodeal-bell.svg" alt="" width={520} height={500} unoptimized/>
 </span>;
}
