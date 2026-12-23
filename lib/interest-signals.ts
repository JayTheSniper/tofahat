import type { MarketCategory } from './market-categories';

type Signal={category:MarketCategory;term:string;at:number};
const KEY='tofahat-interest-signals-v1';
export function recordInterest(category:MarketCategory,term:string){
 try{
  const clean=term.normalize('NFKC').trim().slice(0,80);
  if(!clean)return;
  const prior=JSON.parse(localStorage.getItem(KEY)||'[]') as Signal[];
  const next=[{category,term:clean,at:Date.now()},...prior.filter(x=>x.term.toLowerCase()!==clean.toLowerCase())].slice(0,30);
  localStorage.setItem(KEY,JSON.stringify(next));
 }catch{}
}
export function readInterestSignals():Signal[]{
 try{
  const now=Date.now(),raw=JSON.parse(localStorage.getItem(KEY)||'[]') as Signal[];
  return Array.isArray(raw)?raw.filter(x=>x&&typeof x.term==='string'&&Number.isFinite(x.at)&&now-x.at<45*24*60*60*1000).slice(0,30):[];
 }catch{return[];}
}
