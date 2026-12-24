const REFERRAL_KEY='fomodeal-pending-referral';
const REFERRAL_EXPIRY_KEY='fomodeal-pending-referral-expiry';
const REFERRAL_COOKIE='fomo_partner_ref';
const YEAR_SECONDS=365*24*60*60;
export const PUBLIC_ORIGIN='https://fomodeal.com';

// Referral codes are attribution labels. Eligibility and rewards remain server decisions.
export function referralCode(value:string|null|undefined):string {
 const code=(value||'').trim().toUpperCase();
 return /^[A-Z0-9_-]{3,64}$/.test(code)?code:'';
}
export function referralUrl(path:string,code:string):string {
 const url=new URL(path,PUBLIC_ORIGIN);
 const clean=referralCode(code);
 if(clean){url.searchParams.set('ref',clean);url.searchParams.set('brokerId',clean);}
 return url.href;
}
export function rememberReferral(search:string){
 if(typeof window==='undefined')return '';
 const params=new URLSearchParams(search);
 const code=referralCode(params.get('ref')||params.get('brokerId'));
 if(code){try{localStorage.setItem(REFERRAL_KEY,code);localStorage.setItem(REFERRAL_EXPIRY_KEY,String(Date.now()+YEAR_SECONDS*1000));}catch{}try{document.cookie=`${REFERRAL_COOKIE}=${encodeURIComponent(code)}; Max-Age=${YEAR_SECONDS}; Path=/; SameSite=Lax${location.protocol==='https:'?'; Secure':''}`;}catch{}}
 return code;
}
export function pendingReferral():string {
 if(typeof window==='undefined')return '';
 let code='';try{code=referralCode(localStorage.getItem(REFERRAL_KEY));const expires=Number(localStorage.getItem(REFERRAL_EXPIRY_KEY));if(code&&expires&&expires>Date.now())return code;if(code&&!expires){localStorage.setItem(REFERRAL_EXPIRY_KEY,String(Date.now()+YEAR_SECONDS*1000));return code;}if(code){localStorage.removeItem(REFERRAL_KEY);localStorage.removeItem(REFERRAL_EXPIRY_KEY);}}catch{}
 try{const cookie=document.cookie.split('; ').find(item=>item.startsWith(REFERRAL_COOKIE+'='))?.split('=').slice(1).join('=');return referralCode(cookie?decodeURIComponent(cookie):'');}catch{return '';}
}
export function clearReferral(){
 if(typeof window!=='undefined'){try{localStorage.removeItem(REFERRAL_KEY);localStorage.removeItem(REFERRAL_EXPIRY_KEY);}catch{}try{document.cookie=`${REFERRAL_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;}catch{}}
}
