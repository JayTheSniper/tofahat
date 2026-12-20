export type DeviceSpec={height:number;width:number;depth:number;source:string;pro:boolean};
const rows:[string,number,number,number,string][]=[
 ['16 Pro Max',163,77.6,8.25,'121032'],['16 Pro',149.6,71.5,8.25,'121031'],['16',147.6,71.6,7.8,'121029'],
 ['15 Pro Max',159.9,76.7,8.25,'111828'],['15 Pro',146.6,70.6,8.25,'111829'],['15',147.6,71.6,7.8,'111831'],
 ['14 Pro Max',160.7,77.6,7.85,'111846'],['14 Pro',147.5,71.5,7.85,'111849'],['14',146.7,71.5,7.8,'111850'],
 ['13 Pro',146.7,71.5,7.65,'111871'],['13',146.7,71.5,7.65,'111872']
];
export function deviceSpec(model:string):DeviceSpec|null{
 const match=model.trim().match(/^iphone\s+(\d+)(?:\s+(pro(?:\s+max)?))?(?:\s+\d+\s*gb)?$/i);
 if(!match)return null;
 const name=(match[1]+(match[2]?' '+match[2]:'')).toLowerCase();
 const row=rows.find(r=>r[0].toLowerCase()===name);
 return row?{height:row[1],width:row[2],depth:row[3],source:'https://support.apple.com/en-us/'+row[4],pro:name.includes('pro')}:null;
}
