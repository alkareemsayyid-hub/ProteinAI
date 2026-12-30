import {PORTION_DATA} from "./portion-data.ts";
import {cmp,decimal,div,format,mul,nonnegative,ZERO} from "./decimal.ts";
export type HouseholdPortion=typeof PORTION_DATA[number];
export type PortionSource={kind:"household";id:string;count:string};
export const portionOptions=(foodRefId:string):HouseholdPortion[]=>PORTION_DATA.filter(r=>r.foodRefId===foodRefId);
export function portionInGrams(foodRefId:string,id:string,count:string){
 const row=PORTION_DATA.find(r=>r.id===id&&r.foodRefId===foodRefId);if(!row)throw Error("Ukuran tidak cocok dengan bahan.");
 const n=nonnegative(count);if(cmp(n,ZERO)<=0||cmp(n,decimal("100000"))>0)throw Error("Jumlah ukuran tidak valid.");
 const grams=div(mul(n,decimal(row.gramWeight)),decimal(row.baseAmount));
 if(cmp(grams,ZERO)<=0||cmp(grams,decimal("100000"))>0)throw Error("Berat di luar batas.");
 // Store only an explicitly applied household estimate, rounded at the conversion boundary.
 const value=format(grams,6).replace(/(\.\d*?)0+$/,"$1").replace(/\.$/,"");if(decimal(value).n===0n)throw Error("Porsi terlalu kecil.");
 return {amount:value,source:{kind:"household" as const,id,count:count.replace(",",".")},row};
}
export function portionNote(foodRefId:string,source:PortionSource){
 const {row}=portionInGrams(foodRefId,source.id,source.count);
 return "Estimasi pengguna: "+source.count+" × "+row.measure+" (acuan "+row.baseAmount+" = "+row.gramWeight+" g; USDA FDC food_portion "+row.id+")";
}
