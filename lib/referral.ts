const REFERRAL_KEY='fomodeal-pending-referral';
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
 if(typeof window==='undefined')return;
 const params=new URLSearchParams(search);
 const code=referralCode(params.get('ref')||params.get('brokerId'));
 if(code)try{localStorage.setItem(REFERRAL_KEY,code);}catch{}
}
export function pendingReferral():string {
 if(typeof window==='undefined')return '';
 try{return referralCode(localStorage.getItem(REFERRAL_KEY));}catch{return '';}
}
export function clearReferral(){
 if(typeof window!=='undefined')try{localStorage.removeItem(REFERRAL_KEY);}catch{}
}
