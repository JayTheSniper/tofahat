export const appraisalCategories=['phones','accessories','computers','audio','gaming','appliances','electronics','other'] as const;
export type AppraisalCategory=typeof appraisalCategories[number];
export type Appraisal={
 title:string;specs:string;category:AppraisalCategory;grade:'A+'|'A'|'B'|'unknown';
 priceEgp:number|null;priceSar:number|null;durationMinutes:5|15|30;notes:string;
 source:'gemini'|'illustrative';
};
function price(value:unknown):number|null{
 return typeof value==='number'&&Number.isFinite(value)&&value>=1&&value<=10000000
  ?Math.round(value*100)/100:null;
}
export function parseAppraisal(value:unknown):Appraisal|null{
 if(!value||typeof value!=='object')return null;
 const v=value as Record<string,unknown>;
 if(typeof v.title!=='string'||!v.title.trim()||!appraisalCategories.includes(v.category as AppraisalCategory)||
  !['A+','A','B','unknown'].includes(String(v.grade))||![5,15,30].includes(Number(v.durationMinutes)))return null;
 return {title:v.title.trim().slice(0,80),category:v.category as AppraisalCategory,
  specs:typeof v.specs==='string'?v.specs.trim().slice(0,300):'',
  grade:v.grade as Appraisal['grade'],priceEgp:price(v.priceEgp),priceSar:price(v.priceSar),
  durationMinutes:Number(v.durationMinutes) as Appraisal['durationMinutes'],
  notes:typeof v.notes==='string'?v.notes.slice(0,500):'',source:'gemini'};
}
export function illustrativeAppraisal(title:string,egp:number):Appraisal{
 return {title:title.slice(0,80),specs:'',category:'other',grade:'unknown',priceEgp:price(egp),priceSar:null,
  durationMinutes:15,notes:'Illustrative local reference. No photo analysis was performed.',source:'illustrative'};
}
export const imageTypes=['image/jpeg','image/png','image/webp'];
export const maxImageBytes=4*1024*1024;
