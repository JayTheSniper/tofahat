export type TransactionalNotice={kind:'welcome'|'bid-win'|'receipt';subject:string;html:string};
export async function sendTransactionalEmail(to:string,notice:TransactionalNotice){
 const key=process.env.RESEND_API_KEY;
 if(!key){console.info('[email:console-fallback]',{to,kind:notice.kind,subject:notice.subject});return {sent:false,mode:'console' as const};}
 const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.RESEND_FROM_EMAIL||'FomoDeal <notifications@fomodeal.com>',to:[to],subject:notice.subject,html:notice.html})});
 if(!response.ok)throw new Error('Email provider rejected the message.');
 return {sent:true,mode:'resend' as const};
}
export function whatsappConfirmation(phone:string,message:string){const digits=phone.replace(/\D/g,'');return `https://wa.me/${digits}?text=${encodeURIComponent(message+' https://fomodeal.com/download')}`;}
