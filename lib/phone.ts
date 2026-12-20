export function normalizePhone(input:string):string|null{
 const digits=input.trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c>='۰'?0x6f0:0x660))).replace(/[\s()-]/g,'');
 const international=digits.startsWith('0020')?'+'+digits.slice(2):/^01[0125]\d{8}$/.test(digits)?'+20'+digits.slice(1):digits;
 return /^\+[1-9]\d{7,14}$/.test(international)?international:null;
}
