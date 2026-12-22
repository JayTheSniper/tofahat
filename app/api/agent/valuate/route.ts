import { appraisalCategories, illustrativeAppraisal, imageTypes, maxImageBytes, parseAppraisal } from '@/lib/appraisal';
import { localComparablePrice } from '@/lib/arena';

const schema={
 type:'OBJECT',
 properties:{
  title:{type:'STRING'},specs:{type:'STRING'},category:{type:'STRING',enum:[...appraisalCategories]},
  grade:{type:'STRING',enum:['A+','A','B','unknown']},
  priceEgp:{type:'NUMBER',nullable:true},priceSar:{type:'NUMBER',nullable:true},
  durationMinutes:{type:'STRING',enum:['5','15','30']},notes:{type:'STRING'}
 },
  required:['title','specs','category','grade','priceEgp','priceSar','durationMinutes','notes']
};
export async function POST(request:Request){
 let form:FormData;
 try{form=await request.formData();}catch{return Response.json({error:'Invalid form data'},{status:400});}
 const locale=form.get('locale')==='ar'?'Arabic':'English';
 const image=form.get('image'),hint=typeof form.get('hint')==='string'?String(form.get('hint')).trim().slice(0,80):'';
 if(!(image instanceof File)||!imageTypes.includes(image.type)||image.size<1||image.size>maxImageBytes){
  return Response.json({error:'Choose a JPEG, PNG or WebP image up to 4 MB.'},{status:400});
 }
 function fallback(){
  const p=localComparablePrice(hint);
  return p===null?Response.json({error:'Photo appraisal is unavailable. Enter a known model for an illustrative reference.'},{status:503}):
   Response.json({appraisal:illustrativeAppraisal(hint,p/100)});
 }
 const key=process.env.GEMINI_API_KEY;
 // A server key enables real appraisal; without one, keep the explicit local reference fallback.
 if(!key)return fallback();
 try{
  const data=Buffer.from(await image.arrayBuffer()).toString('base64');
  const prompt='Identify the visible product and its likely model. Return concise visible or model-associated specifications (such as storage, size, generation, color) in specs; use an empty string when unclear and never invent details. Grade visible cosmetic condition only: A+ excellent, A good, B worn, unknown if unclear. Do not infer functional condition or authenticity. Estimate rough resale prices separately in EGP for Egypt and SAR for Saudi Arabia. These are unverified estimates, not live market quotes. Return null for prices you cannot reasonably estimate. Suggest a 5, 15 or 30 minute auction duration. Explain uncertainty briefly.'+
   (' Write notes in '+locale+'.')+(hint?' User-supplied model hint: '+hint:'');
 const primary=process.env.GEMINI_VISION_MODEL?.trim()||'gemini-flash-lite-latest';
  const configuredFallbacks=(process.env.GEMINI_VISION_FALLBACK_MODELS||'gemini-2.5-flash')
   .split(',').map(model=>model.trim()).filter(Boolean);
  const models=[...new Set([primary,...configuredFallbacks])];
  for(const model of models){
   try{
    const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{
     method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},
     body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt},{inlineData:{mimeType:image.type,data}}]}],
      generationConfig:{responseMimeType:'application/json',responseSchema:schema}}),
     signal:AbortSignal.timeout(7000)
    });
    if(!response.ok)continue;
    const payload=await response.json() as {candidates?:{content?:{parts?:{text?:string;thought?:boolean}[]}}[]};
    const text=payload.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('');
    if(!text)continue;
    const appraisal=parseAppraisal(JSON.parse(text));
    if(appraisal)return Response.json({appraisal});
   }catch{continue;}
  }
  return fallback();
 }catch{return fallback();}
}
