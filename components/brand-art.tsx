import Image from 'next/image';

export function BrandLogo(){
 return <span className="brand-art fomo-brand" aria-hidden="true">
  <Image src="/fomodeal-mark.webp" alt="" width={116} height={146} priority unoptimized/>
  <span>fomodeal</span>
 </span>;
}

export function CharacterArt({className='',pose='rest'}:{className?:string;pose?:'rest'|'point'}){
 return <span key={pose} className={'character-art '+className+(pose==='point'?' character-point':'')} aria-hidden="true">
  <Image src="/fomodeal-mascot.webp" alt="" width={580} height={715} sizes="(max-width: 600px) 100px, 160px"/>
 </span>;
}
