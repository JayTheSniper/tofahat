import Image from 'next/image';
export function BrandLogo(){
 return <span className="brand-art" aria-hidden="true">
  <Image className="art-light" src="/tofahat-logo-dark.webp" alt="" width={550} height={260} priority/>
  <Image className="art-dark" src="/tofahat-logo-white.svg" alt="" width={547} height={262} priority unoptimized/>
 </span>;
}
export function CharacterArt({className=''}:{className?:string}){
 return <span className={'character-art '+className} aria-hidden="true">
  <Image className="art-light" src="/tofahat-green-mascot.webp" alt="" width={480} height={461}/>
  <Image className="art-dark" src="/tofahat-mascot-white.webp" alt="" width={480} height={461}/>
 </span>;
}
