import Image from 'next/image';

export function BrandLogo(){
 return <span className="brand-art fomo-brand" aria-hidden="true">
  <Image src="/fomo-brand/mark.svg" alt="" width={850} height={1050} priority unoptimized/>
  <span className="fomo-wordmark"><b dir="rtl">فومو ديل</b><small dir="ltr">Fomo Deal</small></span>
 </span>;
}

export function CharacterArt({className='',pose='rest'}:{className?:string;pose?:'rest'|'point'}){
 return <span key={pose} className={'character-art '+className+(pose==='point'?' character-point':'')} aria-hidden="true">
  <Image src="/fomo-brand/bell-mascot.svg" alt="" width={520} height={500} unoptimized sizes="(max-width: 600px) 100px, 160px"/>
 </span>;
}
