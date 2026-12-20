'use client';
import Image from 'next/image';
export type FomoScene='seated'|'inspect'|'walking'|'phone';
const scenes:Record<FomoScene,'seated'|'standing'>={seated:'seated',inspect:'standing',walking:'standing',phone:'seated'};
export function FomoPose({scene,className=''}:{scene:FomoScene;className?:string}){
 const art=scenes[scene];
 return <Image src="/fomo-brand/bell-mascot.svg" alt="" width={520} height={500} unoptimized className={'fomo-pose '+className+' bell-pose-'+art}/>;
}
export function sceneForPath(path:string):FomoScene {
 if(path.startsWith('/inspection')||path.startsWith('/listing'))return 'inspect';
 if(path.startsWith('/wallet')||path.startsWith('/rewards'))return 'phone';
 if(path.startsWith('/sell')||path.startsWith('/auctions'))return 'walking';
 return 'seated';
}
