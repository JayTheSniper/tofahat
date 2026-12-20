'use client';
import Image from 'next/image';
export type FomoScene='seated'|'inspect'|'walking'|'phone';
const scenes:Record<FomoScene,'seated'|'standing'>={seated:'seated',inspect:'standing',walking:'standing',phone:'seated'};
export function FomoPose({scene,className=''}:{scene:FomoScene;className?:string}){
 const art=scenes[scene];
 return <Image src={'/fomo-brand/'+art+'.svg'} alt="" width={art==='seated'?650:575} height={art==='seated'?640:630} unoptimized className={'fomo-pose '+className}/>;
}
export function sceneForPath(path:string):FomoScene {
 if(path.startsWith('/inspection')||path.startsWith('/listing'))return 'inspect';
 if(path.startsWith('/wallet')||path.startsWith('/rewards'))return 'phone';
 if(path.startsWith('/sell')||path.startsWith('/auctions'))return 'walking';
 return 'seated';
}
