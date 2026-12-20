'use client';
import Image from 'next/image';
export type FomoScene='seated'|'inspect'|'walking'|'phone';
const dimensions:Record<FomoScene,[number,number]>={seated:[425,440],inspect:[292,460],walking:[355,465],phone:[365,440]};
export function FomoPose({scene,className=''}:{scene:FomoScene;className?:string}){
 const [width,height]=dimensions[scene];
 return <Image src={'/fomo-scenes/'+scene+'.svg'} alt="" width={width} height={height} unoptimized className={'fomo-pose '+className}/>;
}
export function sceneForPath(path:string):FomoScene {
 if(path.startsWith('/inspection')||path.startsWith('/listing'))return 'inspect';
 if(path.startsWith('/wallet')||path.startsWith('/rewards'))return 'phone';
 if(path.startsWith('/sell')||path.startsWith('/auctions'))return 'walking';
 return 'seated';
}
