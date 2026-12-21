/opt/homebrew/Library/Homebrew/cmd/shellenv.sh: line 18: /bin/ps: Operation not permitted
'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { MarketEntry } from './market-entry';
import { HomeBid } from './home-bid';
import type { ArenaAuction } from '@/lib/arena';

type Action = {kind:'account'|'sell'} | {kind:'bid';auction:ArenaAuction};
const SheetContext=createContext<(action:Action)=>void>(()=>{});
export function useActionSheet(){return useContext(SheetContext);}
export function ActionSheetProvider({children,ar}:{children:React.ReactNode;ar:boolean}){
 const [action,setAction]=useState<Action|null>(null);
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{
  if(action&&!dialog.current?.open)dialog.current?.showModal();
 },[action]);
 function close(){dialog.current?.close();setAction(null);}
 const minimum=action?.kind==='bid'?(action.auction.highest_piasters===null?action.auction.start_piasters:action.auction.highest_piasters+action.auction.increment_piasters):0;
 return <SheetContext.Provider value={setAction}>{children}
  <dialog ref={dialog} className="action-sheet" onClose={()=>setAction(null)} onClick={e=>{if(e.target===e.currentTarget)close();}}>
   {action&&<div className="sheet-inner">
    <div className="sheet-header"><strong>{ar?'أهلاً بك في فومو ديل':'Welcome to FomoDeal'}</strong>
     <button className="pill" onClick={close} aria-label={ar?'إغلاق':'Close'}><X size={18}/></button></div>
    <MarketEntry>
     {action.kind==='bid'?<><h2>{action.auction.title}</h2>
      <HomeBid id={action.auction.id} listingId={action.auction.listing_id} title={action.auction.title} endsAt={action.auction.ends_at} minimum={minimum} onBid={()=>window.dispatchEvent(new Event('tofahat-bid'))}/>
     </>:<Link className="primary" href={action.kind==='sell'?'/sell':'/account'} onClick={close}>
      {action.kind==='sell'?(ar?'تابع لعرض سلعتك':'Continue to list an item'):(ar?'افتح ملفك الشخصي':'Open your profile')}
     </Link>}
    </MarketEntry>
   </div>}
  </dialog>
 </SheetContext.Provider>;
}
export function SheetButton({kind,children,className}:{kind:'account'|'sell';children:React.ReactNode;className?:string}){
 const open=useActionSheet();
 return <button className={className} onClick={()=>open({kind})}>{children}</button>;
}
