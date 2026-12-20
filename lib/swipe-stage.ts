export function stageIndex(scrollTop:number,height:number,count:number):number{
 if(!Number.isFinite(scrollTop)||!Number.isFinite(height)||height<=0||count<=0)return 0;
 return Math.max(0,Math.min(count-1,Math.round(scrollTop/height)));
}
export function moveStage(index:number,delta:number,count:number):number{
 return Math.max(0,Math.min(Math.max(0,count-1),index+delta));
}
export function galleryUrls(value:unknown,primary:unknown):string[]{
 const values=[primary,...(Array.isArray(value)?value:[])];
 return [...new Set(values.filter((x):x is string=>typeof x==='string'&&/^https:\/\//i.test(x)))].slice(0,8);
}
