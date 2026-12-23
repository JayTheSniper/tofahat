import { parseAppraisal } from '@/lib/appraisal';

type Input={transcript?:unknown;locale?:unknown};
const audioTypes=new Set(['audio/webm','audio/mp4','audio/ogg','audio/mpeg','audio/wav','audio/x-wav']);
const maxAudioBytes=8*1024*1024;

export async function POST(request:Request){
 let transcript='',locale='en',audio:File|null=null;
 const contentType=request.headers.get('content-type')||'';
 if(contentType.includes('multipart/form-data')){
  let form:FormData;
  try{form=await request.formData();}catch{return Response.json({error:'Invalid audio form.'},{status:400});}
  const raw=form.get('audio');locale=form.get('locale')==='ar'?'ar':'en';
  if(raw instanceof File)audio=raw;
  if(!audio||!audioTypes.has(audio.type.split(';',1)[0].trim().toLowerCase())||audio.size<1||audio.size>maxAudioBytes){
   return Response.json({error:'Record a supported audio clip up to 8 MB.'},{status:400});
  }
 }else{
  let input:Input;
  try{input=await request.json() as Input;}catch{return Response.json({error:'Invalid request.'},{status:400});}
  transcript=typeof input.transcript==='string'?input.transcript.trim().slice(0,600):'';
  locale=input.locale==='ar'?'ar':'en';
  if(!transcript)return Response.json({error:'Speech text is required.'},{status:400});
 }
 const key=process.env.GEMINI_API_KEY;
 if(!key)return Response.json({error:'Voice listing is not configured.'},{status:503});
 const model=process.env.GEMINI_VISION_MODEL?.trim()||'gemini-flash-lite-latest';
 const prompt='Create a draft product listing from '+(audio?'the attached seller voice recording':'the seller transcript')+'. For audio, first transcribe the spoken product details, then extract only facts the seller stated. Return only JSON with title, category, grade, priceEgp, priceSar, durationMinutes, and notes. Allowed categories: phones, accessories, computers, audio, gaming, appliances, electronics, other. Grade must be A+, A, B, or unknown. Prices are numeric resale estimates or null; do not invent exact specifications absent from speech. Set notes to concise product specs stated by the seller. Use 5, 15, or 30 for durationMinutes. Write title and notes in '+(locale==='ar'?'Arabic':'English')+'. If price is ambiguous, return null for that currency.'+(transcript?' Seller said: '+transcript:'');
 try{
  const contents=audio?[{role:'user',parts:[{text:prompt},{inlineData:{mimeType:audio.type.split(';',1)[0].trim().toLowerCase(),data:Buffer.from(await audio.arrayBuffer()).toString('base64')}}]}]:[{role:'user',parts:[{text:prompt}]}];
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{
   method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},signal:AbortSignal.timeout(10000),
   body:JSON.stringify({contents,generationConfig:{responseMimeType:'application/json',temperature:0.1,maxOutputTokens:300}}),
  });
  if(!response.ok)return Response.json({error:'Voice parsing is unavailable.'},{status:503});
  const data=await response.json() as {candidates?:Array<{content?:{parts?:Array<{text?:string;thought?:boolean}>}}>};
  const text=data.candidates?.[0]?.content?.parts?.filter(part=>!part.thought).map(part=>part.text||'').join('');
  let parsed:unknown;
  try{parsed=JSON.parse(text||'');}catch{return Response.json({error:'Voice listing could not be parsed.'},{status:502});}
  const appraisal=parseAppraisal(parsed);
  return appraisal?Response.json({appraisal}):Response.json({error:'Voice listing could not be parsed.'},{status:502});
 }catch{return Response.json({error:'Voice parsing is unavailable.'},{status:503});}
}
