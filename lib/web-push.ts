import { createCipheriv, createECDH, createHmac, createPrivateKey, createSign, randomBytes } from 'node:crypto';

const b64url=(value:Buffer|string)=>Buffer.from(value).toString('base64url');
const fromB64url=(value:string)=>Buffer.from(value.replace(/-/g,'+').replace(/_/g,'/'),'base64');
const extract=(salt:Buffer,ikm:Buffer)=>createHmac('sha256',salt).update(ikm).digest();
function expand(prk:Buffer,info:Buffer,length:number){let previous=Buffer.alloc(0),output=Buffer.alloc(0),counter=1;while(output.length<length){previous=createHmac('sha256',prk).update(Buffer.concat([previous,info,Buffer.from([counter++])])).digest();output=Buffer.concat([output,previous]);}return output.subarray(0,length);}
const vapidPublic=()=>process.env.FOMO_VAPID_PUBLIC_KEY||'';
function vapidToken(endpoint:string){
 const publicKey=vapidPublic(),privateKey=process.env.FOMO_VAPID_PRIVATE_KEY||'';
 if(publicKey.length!==87||privateKey.length<40)throw new Error('Push keys are not configured.');
 const decoded=fromB64url(publicKey),d=fromB64url(privateKey);
 if(decoded.length!==65||decoded[0]!==4||d.length!==32)throw new Error('Invalid VAPID key format.');
 const jwk={kty:'EC',crv:'P-256',x:b64url(decoded.subarray(1,33)),y:b64url(decoded.subarray(33,65)),d:b64url(d)};
 const key=createPrivateKey({key:jwk,format:'jwk'});
 const header=b64url(JSON.stringify({typ:'JWT',alg:'ES256'}));
 const audience=new URL(endpoint).origin;
 const payload=b64url(JSON.stringify({aud:audience,exp:Math.floor(Date.now()/1000)+12*60*60,sub:process.env.FOMO_VAPID_SUBJECT||'mailto:support@fomodeal.com'}));
 const unsigned=header+'.'+payload,sign=createSign('SHA256');sign.update(unsigned);sign.end();
 const signature=sign.sign({key,dsaEncoding:'ieee-p1363'});
 return unsigned+'.'+b64url(signature);
}
function encryptedPayload(subscription:{keys:{p256dh:string;auth:string}},payload:string){
 const receiver=fromB64url(subscription.keys.p256dh),auth=fromB64url(subscription.keys.auth);
 if(receiver.length!==65||receiver[0]!==4||auth.length<16)throw new Error('Invalid push subscription keys.');
 const ecdh=createECDH('prime256v1');ecdh.generateKeys();
 const sender=ecdh.getPublicKey(undefined,'uncompressed'),secret=ecdh.computeSecret(receiver),salt=randomBytes(16);
 const keyInfo=Buffer.concat([Buffer.from('WebPush: info\0'),receiver,sender]);
 const ikm=expand(extract(auth,secret),keyInfo,32);
 const prk=extract(salt,ikm);
 const cek=expand(prk,Buffer.from('Content-Encoding: aes128gcm\0'),16);
 const nonce=expand(prk,Buffer.from('Content-Encoding: nonce\0'),12);
 const cipher=createCipheriv('aes-128-gcm',cek,nonce);
 const encrypted=Buffer.concat([cipher.update(Buffer.concat([Buffer.from(payload),Buffer.from([2])])),cipher.final(),cipher.getAuthTag()]);
 const header=Buffer.alloc(21);salt.copy(header,0);header.writeUInt32BE(4096,16);header[20]=sender.length;
 return Buffer.concat([header,sender,encrypted]);
}
export async function sendWebPush(subscription:{endpoint:string;keys:{p256dh:string;auth:string}},payload:string){
 const token=vapidToken(subscription.endpoint),body=encryptedPayload(subscription,payload);
 return fetch(subscription.endpoint,{method:'POST',headers:{Authorization:`vapid t=${token}, k=${vapidPublic()}`,'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream','TTL':'300','Urgency':'normal'},body});
}
