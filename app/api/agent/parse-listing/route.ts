import { parseAppraisal } from '@/lib/appraisal';

type Input={transcript?:unknown;locale?:unknown};

export async function POST(request:Request){
 let input:Input;
 try{input=await request.json() as Input;}catch{return Response.json({error:'Invalid request.'},{status:400});}
 const transcript=typeof input.transcript==='string'?input.transcript.trim().slice(0,600):'';
 const locale=input.locale==='ar'?'ar':'en';
 if(!transcript)return Response.json({error:'Speech text is required.'},{status:400});
 const key=process.env.GEMINI_API_KEY;
 if(!key)return Response.json({error:'Voice listing is not configured.'},{status:503});
 const model=process.env.GEMINI_VISION_MODEL||'gemini-flash-lite-latest';
 const prompt='Turn the seller\'s spoken product description into a draft marketplace listing. Return only JSON with title, category, grade, priceEgp, priceSar, durationMinutes, and notes. Allowed categories: phones, accessories, computers, audio, gaming, appliances, electronics, other. Grade must be A+, A, B, or unknown. Prices are numeric resale estimates or null; do not invent exact specifications absent from speech. Set notes to concise product specs stated by the seller. Use 5, 15, or 30 for durationMinutes. Write title and notes in '+locale+'. If price is ambiguous, return null for that currency. Seller said: '+transcript;
 try{
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{
   method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},signal:AbortSignal.timeout(8000),
   body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json',temperature:0.1,maxOutputTokens:300}}),
  });
  if(!response.ok)return Response.json({error:'Voice parsing is unavailable.'},{status:503});
  const data=await response.json() as {candidates?:Array<{content?:{parts?:Array<{text?:string}>}}>};
  const text=data.candidates?.[0]?.content?.parts?.find(part=>typeof part.text==='string')?.text;
  let parsed:unknown;
  try{parsed=JSON.parse(text||'');}catch{return Response.json({error:'Voice listing could not be parsed.'},{status:502});}
  const appraisal=parseAppraisal(parsed);
  return appraisal?Response.json({appraisal}):Response.json({error:'Voice listing could not be parsed.'},{status:502});
 }catch{return Response.json({error:'Voice parsing is unavailable.'},{status:503});}
}
