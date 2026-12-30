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
