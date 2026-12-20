import Image from 'next/image';
export function BrandLogo(){
 return <span className="brand-art" aria-hidden="true">
  <Image className="art-light" src="/tofahat-logo-chrome.svg" alt="" width={547} height={262} priority unoptimized/>
  <Image className="art-dark" src="/tofahat-logo-white.svg" alt="" width={547} height={262} priority unoptimized/>
 </span>;
}
export function CharacterArt({className='',pose='rest'}:{className?:string;pose?:'rest'|'point'|'seated'}){
 return <span key={pose} className={'character-art '+className+(pose==='point'?' character-point':'')} aria-hidden="true">
  <Image className="art-light" src={pose==='seated'?'/tofahat-character-seated.webp':pose==='point'?'/tofahat-character-point.webp':'/tofahat-character-chrome.webp'} alt="" width={580} height={914}/>
  <Image className="art-dark" src={pose==='seated'?'/tofahat-character-seated-silver.webp':pose==='point'?'/tofahat-character-point-silver.webp':'/tofahat-character-silver.webp'} alt="" width={580} height={914}/>
 </span>;
}
