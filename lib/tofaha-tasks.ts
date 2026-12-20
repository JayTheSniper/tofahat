export type TofahaTask = { href: string; label: string };
export function resolveTofahaTask(input: string, ar: boolean): TofahaTask {
 const text=input.trim().slice(0,120);
 const normalized=text.toLowerCase();
 if(/مزاد|مزايد|auction|bidding/.test(normalized)) return {href:'/auctions',label:ar?'افتح ساحة المزادات':'Open auctions'};
 if(/فحص|certif|inspect|معتمد/.test(normalized)) return {href:'/inspection',label:ar?'افتح صفحة الفحص':'Open inspection'};
 if(/كيت|إكسسوار|اكسسوار|kit|accessor|حماية/.test(normalized)) return {href:'/kit',label:ar?'افتح فومو ديل كيت':'Open Fomo Deal Kit'};
 if(/محفظة|wallet|رصيد/.test(normalized)) return {href:'/wallet',label:ar?'افتح المحفظة':'Open wallet'};
 if(/أبيع|ابيع|بيع|sell|list my/.test(normalized)) return {href:'/sell',label:ar?'افتح صفحة البيع':'Open selling'};
 const query=text.replace(/^(ابحث عن|أبحث عن|دور على|عايز|find|search for|search)\s*/i,'').replace(/آيفون|ايفون|آي فون/g,'iPhone').trim();
 return {href:'/?q='+encodeURIComponent(query)+'#market-list',label:ar?'ابحث في السوق عن «'+(query||text)+'»':'Search the market for “'+(query||text)+'”'};
}
