import { CATALOG_DATA,CATALOG_RELEASE } from "./catalog-data.ts";
import type { ItemInput } from "./journal.ts";
export type CatalogFood=typeof CATALOG_DATA[number];
const norm=(s:string)=>s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu," ").trim();
export const catalogCount=CATALOG_DATA.length;
export function searchCatalog(query:string):CatalogFood[]{
  const q=norm(query);if(!q)return [];
  return CATALOG_DATA.filter(f=>[f.name,...f.aliases,f.description].some(n=>norm(n).includes(q))).sort((a,b)=>Number(![a.name,...a.aliases].some(n=>norm(n)===q))-Number(![b.name,...b.aliases].some(n=>norm(n)===q))).slice(0,12);
}
export function catalogItem(f:CatalogFood,id:string):ItemInput{
  return {id,name:f.name,amount:"",basisAmount:"100",unit:"g",condition:f.condition,source:CATALOG_RELEASE+" · "+f.description+" · https://fdc.nal.usda.gov/food-details/"+f.fdcId+"/nutrients",evidence:"estimated",origin:{kind:"catalog",id:f.id,version:CATALOG_RELEASE},values:{...f.values}};
}

export function catalogById(id:string):CatalogFood|undefined{return CATALOG_DATA.find(f=>f.id===id);}

// Lexical lookup runs locally and suggests candidates only, never consumption,
// serving size, preparation or ingredient composition. Full token boundaries
// avoid matching words like "nasional" to "nasi". Keep distinct alternatives.
export function suggestCatalogFromText(text:string):{food:CatalogFood;matchedTerm:string}[]{
  const haystack=" "+norm(text.slice(0,4000))+" ";
  return CATALOG_DATA.flatMap(food=>{
    const match=[food.name,...food.aliases].filter(term=>{
      const normalized=norm(term);
      return normalized.length>=2&&normalized!=="tahu"&&haystack.includes(" "+normalized+" ");
    }).sort((a,b)=>norm(b).length-norm(a).length)[0];
    return match?[{food,matchedTerm:match}]:[];
  }).sort((a,b)=>norm(b.matchedTerm).length-norm(a.matchedTerm).length).slice(0,8);
}
