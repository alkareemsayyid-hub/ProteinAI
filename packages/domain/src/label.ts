import { NUTRIENTS, type Nutrient, type BasisUnit } from "./nutrition.ts";
export type LabelProposal={values:Partial<Record<Nutrient,string>>;basis:BasisUnit|null;servingSize:string|null;servingsPerPack:string|null;warnings:string[];confidence:number|null};
const rows:[Nutrient,RegExp][]=[
 ["energy",/^(?:energi total|total energi|total energy|energy|calories)\b/i],
 ["protein",/^protein\b/i],["carbs",/^(?:karbohidrat total|total karbohidrat|karbohidrat|total carbohydrate)\b/i],
 ["fat",/^(?:lemak total|total lemak|total fat)\b/i],["addedSugar",/^(?:termasuk\s+|includes\s+)?(?:gula tambahan|added sugars?)\b/i],
 ["totalSugar",/^(?:gula total|total gula|gula|total sugars?|sugars?)\b/i],
 ["fiber",/^(?:serat pangan|serat|dietary fib(?:er|re))\b/i],["saturatedFat",/^(?:lemak jenuh|saturated fat)\b/i],
 ["sodium",/^(?:natrium|sodium|garam \(natrium\))\b/i],["cholesterol",/^(?:kolesterol|cholesterol)\b/i],
 ["calcium",/^(?:kalsium|calcium)\b/i],["iron",/^(?:zat besi|besi|iron)\b/i],["potassium",/^(?:kalium|potassium)\b/i],
 ["magnesium",/^magnesium\b/i],["zinc",/^(?:seng|zinc)\b/i],["phosphorus",/^(?:fosfor|phosphorus)\b/i],
 ["vitaminC",/^vitamin c\b/i],["vitaminD",/^vitamin d\b/i],["vitaminB12",/^vitamin b12\b/i],["vitaminB6",/^vitamin b6\b/i]
];
const number="([0-9]+(?:[.,][0-9]{1,3})?)";
const clean=(v:string)=>v.replace(",",".");
export function parseLabel(text:string,confidence:number|null=null):LabelProposal{
 const warnings:string[]=[],values:LabelProposal["values"]={},conflicts=new Set<Nutrient>();
 const lines=text.split(/\r?\n/).map(l=>l.replace(/^[\s•*–—-]+/,"").trim()).filter(Boolean);
 const found=new Set<BasisUnit>();
 for(const l of lines){
   if(/(?:jumlah|amount)\s+(?:per|tiap)\s+(?:sajian|serving)|^per\s+(?:sajian|serving)\b/i.test(l))found.add("serving");
   if(/\bper\s+100\s*g\b/i.test(l))found.add("g");
   if(/\bper\s+100\s*ml\b/i.test(l))found.add("ml");
   if(/\b(?:jumlah|amount)\s+per\s+(?:kemasan|package)|^per\s+(?:kemasan|package)\b/i.test(l))found.add("package");
 }
 const basis=found.size===1?[...found][0]:null;
 if(!basis)warnings.push(found.size>1?"Ada beberapa basis/kolom. Isi ulang berdasarkan satu kolom label.":"Basis label belum terbaca. Pilih dan periksa manual.");
 const sizes=lines.flatMap(l=>{const m=l.match(new RegExp("^\\s*(?:takaran saji|serving size)\\s*:?\\s*"+number+"\\s*(g|ml)\\b","i"));return m?[clean(m[1])+" "+m[2].toLowerCase()]:[];});
 const counts=lines.flatMap(l=>{const m=l.match(new RegExp("^"+number+"\\s*(?:sajian per kemasan|servings? per (?:container|package))\\b","i"))??l.match(new RegExp("^(?:jumlah sajian per kemasan|sajian per kemasan|servings? per (?:container|package))\\s*:?\\s*"+number+"\\b","i"));return m?[clean(m[1])]:[];});
 for(const l of lines){
   if(/^(?:energi dari lemak|energy from fat|calories from fat)\b/i.test(l))continue;
   const row=rows.find(([,r])=>r.test(l));if(!row)continue;
   const [code,pattern]=row,tail=l.replace(pattern,"").replace(/^\s*[:=]?\s*/,"");
   const m=[...tail.matchAll(new RegExp(number+"\\s*(kkal|kcal|mg|mcg|µg|μg|g)\\b","gi"))];
   if(m.length!==1||m[0].index!==0||!/^[0-9]/.test(tail)||!/^(?:\s*\d+(?:[.,]\d+)?\s*%\s*(?:AKG|DV)?)?\s*$/i.test(tail.slice((m[0]?.[0]??"").length))||/^[1-9][0-9]*[.,][0-9]{3}$/.test(m[0]?.[1]??"")){warnings.push("Baris perlu diperiksa: "+l.slice(0,100));continue;}
   const unit=m[0][2].toLowerCase().replace("kkal","kcal").replace(/^(mcg|μg)$/,"µg");
   if(unit!==NUTRIENTS[code]){warnings.push("Satuan tidak cocok: "+l.slice(0,100));continue;}
   const v=clean(m[0][1]);
   if(conflicts.has(code))continue;
   if(values[code]!==undefined&&values[code]!==v){delete values[code];conflicts.add(code);warnings.push("Nilai berkonflik: "+code);continue;}
   values[code]=v;
 }
 if(found.size>1||confidence!==null&&confidence<70){for(const k of Object.keys(values))delete values[k as Nutrient];}
 if(confidence!==null&&confidence<85)warnings.push("OCR kurang yakin; cek ulang foto atau ketik nilai manual.");
 if(values.totalSugar!==undefined&&values.addedSugar!==undefined&&Number(values.addedSugar)>Number(values.totalSugar)){delete values.addedSugar;warnings.push("Gula tambahan melebihi gula total; periksa label.");}
 return {values,basis,servingSize:new Set(sizes).size===1?sizes[0]:null,servingsPerPack:new Set(counts).size===1?counts[0]:null,warnings,confidence};
}
