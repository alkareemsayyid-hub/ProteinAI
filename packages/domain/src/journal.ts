import { add, cmp, decimal, nonnegative, div, mul, ZERO, type Rational } from "./decimal.ts";
import { calculate, NUTRIENTS, summarize, type BasisUnit, type Evidence, type Item, type Nutrient, type SourceSnapshot } from "./nutrition.ts";
import { mealCategory, type MealCategory } from "./time.ts";
import {resolvePortion,portionQuantity,portionNote,type PortionSource} from "./portions.ts";

export const CODES=Object.keys(NUTRIENTS) as Nutrient[];
export const MAIN_CODES=["energy","protein","carbs","fat","addedSugar","fiber"] as const;
export const nutrientNames:Record<Nutrient,string>={energy:"Energi",protein:"Protein",carbs:"Karbohidrat",fat:"Lemak",addedSugar:"Gula tambahan",totalSugar:"Gula total (label)",fiber:"Serat",saturatedFat:"Lemak jenuh",sodium:"Natrium",cholesterol:"Kolesterol",calcium:"Kalsium",iron:"Besi",potassium:"Kalium",magnesium:"Magnesium",zinc:"Seng",phosphorus:"Fosfor",vitaminA:"Vitamin A (RAE)",vitaminC:"Vitamin C",vitaminD:"Vitamin D",vitaminB12:"Vitamin B12",folate:"Folat",thiamin:"Tiamin",riboflavin:"Riboflavin",niacin:"Niasin",vitaminB6:"Vitamin B6",vitaminE:"Vitamin E (alfa-tokoferol)",vitaminK:"Vitamin K"};
export type Origin={kind:"catalog"|"label";id:string;version:string};
export type ItemInput={origin?:Origin;portionSource?:PortionSource;id:string;name:string;amount:string;basisAmount:string;unit:BasisUnit;condition:string;source:string;evidence:Exclude<Evidence,"unknown">;values:Partial<Record<Nutrient,string>>};
export type MealInput={name:string;date:string;time:string;category:MealCategory|"auto";items:ItemInput[];note:string;drink:{volumeMl:string;kind:"other"|"water"}|null};
export type MealRecord=MealInput&{id:string;category:MealCategory;categoryMode:"auto"|"explicit";revision:number;createdAt:string;updatedAt:string};
export type MealHead=Omit<MealRecord,"items">;
export type ItemRow=Omit<ItemInput,"values">&{mealId:string;position:number};
export type NutrientRow={id:string;mealId:string;itemId:string;code:Nutrient;snapshot:SourceSnapshot};
export type DrinkInput={date:string;time:string;name:string;kind:"water"|"other";volumeMl:string};
export type DrinkRecord=DrinkInput&{id:string;revision:number;mealId?:string};
export type TargetKey="energy"|"protein"|"carbs"|"fat"|"addedSugar"|"fiber"|"waterMl";
export const TARGET_KEYS:TargetKey[]=["energy","protein","carbs","fat","addedSugar","fiber","waterMl"];
export type TargetInput={effectiveDate:string;values:Partial<Record<TargetKey,string>>;hydrationBasis:"waterOnly"|"allDrinkVolume"};
export type TargetRecord=TargetInput&{id:string;createdAt:string};
export type Review="complete"|"partial"|"unreviewed";
export type AnalysisRecord={id:string;revision:number;draft:MealInput;createdAt:string;convertedMealId?:string};

export function assertDate(value:string):string {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||value<"1900-01-01"||value>"2200-12-31"||!Number.isFinite(Date.parse(value+"T00:00:00Z"))||new Date(value+"T00:00:00Z").toISOString().slice(0,10)!==value) throw new Error("Tanggal tidak valid.");
  return value;
}
function bounded(s:string,label:string,max:number,allowEmpty=false):string {
  if(typeof s!=="string"||s.trim().length>max||(!allowEmpty&&!s.trim())) throw new Error(label+" tidak valid.");
  return s.trim();
}
function validId(s:string):string { if(!/^[a-zA-Z0-9_-]{1,100}$/.test(s))throw new Error("ID tidak valid.");return s; }
function quantity(s:string,max:string,allowZero:boolean):string {
  const r=nonnegative(s);if(cmp(r,decimal(max))>0||(!allowZero&&cmp(r,ZERO)===0))throw new Error("Jumlah di luar batas validasi.");
  // Canonical textual input (no floating point, decimal comma accepted).
  return s.replace(",",".").replace(/(\.\d*?)0+$/,"$1").replace(/\.$/,"");
}
export function validateMeal(m:MealInput):MealInput {
  assertDate(m.date);mealCategory(m.time,m.category==="auto"?undefined:m.category);
  if(!Array.isArray(m.items)||!m.items.length||m.items.length>30)throw new Error("Masukkan 1–30 komponen makanan.");
  const ids=new Set<string>();
  const items=m.items.map(i=>{
    validId(i.id);if(ids.has(i.id))throw new Error("Komponen duplikat.");ids.add(i.id);
    if(!["g","ml","serving","package"].includes(i.unit)||!["label","reference","estimated"].includes(i.evidence))throw new Error("Basis atau bukti tidak valid.");
    const amount=i.amount===""?"":quantity(i.amount,"100000",false),basisAmount=quantity(i.basisAmount,"100000",false);
    const values:ItemInput["values"]={};
    if(!i.values||typeof i.values!=="object"||Array.isArray(i.values))throw new Error("Nutrisi tidak valid.");
    for(const [k,v] of Object.entries(i.values)){if(!Object.hasOwn(NUTRIENTS,k)||typeof v!=="string")throw new Error("Nutrisi tidak valid.");if(v.trim()!=="")values[k as Nutrient]=quantity(v,"1000000",true);}
    const origin=i.origin; if(origin&&(!["catalog","label"].includes(origin.kind)||typeof origin.id!=="string"||!origin.id||origin.id.length>100||typeof origin.version!=="string"||!origin.version||origin.version.length>100))throw new Error("Asal data tidak valid.");
    let portionSource:PortionSource|undefined;
    if(i.portionSource!==undefined){
      const ps=i.portionSource;if(!ps||i.unit!=="g"||!amount)throw Error("Sumber porsi tidak valid.");
      if(ps.kind==="household"&&(origin?.kind!=="catalog"||origin.version!=="USDA FDC SR Legacy 2018-04"))throw Error("Acuan ukuran porsi memerlukan katalog yang sesuai.");
      const estimate=resolvePortion(ps,origin?.id);
      if(cmp(decimal(estimate.amount),decimal(amount))!==0)throw Error("Berat berbeda dari acuan porsi.");
      portionSource=estimate.source;
    }
    return {...(origin?{origin:{kind:origin.kind,id:origin.id,version:origin.version}}:{}),...(portionSource?{portionSource}:{}),id:i.id,name:bounded(i.name,"Nama komponen",120),amount,basisAmount,unit:i.unit,condition:bounded(i.condition,"Kondisi",150),source:bounded(i.source,"Sumber",350),evidence:i.evidence,values};
  });
  const drink=m.drink?{kind:m.drink.kind,volumeMl:m.drink.volumeMl===""?"":quantity(m.drink.volumeMl,"100000",false)}:null;
  if(drink&&!["water","other"].includes(drink.kind))throw new Error("Jenis minuman tidak valid.");
  return {name:bounded(m.name,"Nama makanan",150),date:m.date,time:m.time,category:m.category,items,note:bounded(m.note,"Catatan",1000,true),drink};
}
export function snapshot(i:ItemInput,code:Nutrient):SourceSnapshot {
  const v=i.values[code]??null;
  return {id:i.origin?.id??"manual-"+i.id,version:i.origin?.version??"manual-v1",sourceValue:v,code,unit:NUTRIENTS[code],basisAmount:i.basisAmount,basisUnit:i.unit,condition:i.condition,evidence:v===null?"unknown":i.portionSource&&i.portionSource.kind!=="weighed"?"estimated":i.evidence,assumption:i.source+(i.portionSource?" · "+portionNote(i.origin?.id,i.portionSource):"")};
}
export function calculatedItems(meals:readonly MealInput[],codes:readonly Nutrient[]=CODES):Item[] {
  return meals.flatMap((m,index)=>m.items.map(i=>({id:index+"_"+i.id,name:i.name,nutrients:codes.map(code=>{
    const src=snapshot(i,code);
    // Missing quantity makes calculated amount unknown, even if source declaration is known.
    return i.amount===""?{code,value:null,evidence:"unknown" as const,source:src,portion:{amount:"",unit:i.unit}}:calculate(src,{amount:i.amount,unit:i.unit},portionQuantity(i.amount,i.portionSource));
  })})));
}
export function mealSummary(meals:readonly MealInput[],code:Nutrient){return summarize(calculatedItems(meals,[code]),code);}
// Conditional scenario: vary only explicit user ranges; hold all other known
// ingredients fixed at their recorded quantity. Missing components stay missing.
export function mealScenario(meal:MealInput,code:Nutrient){
  let low=ZERO,high=ZERO,known=0,varied=0;const missing:string[]=[];
  for(const i of meal.items){
    const value=i.values[code];
    if(!i.amount||value===undefined||value===""){missing.push(i.name);continue;}
    const factor=div(nonnegative(value),nonnegative(i.basisAmount));
    const actual=portionQuantity(i.amount,i.portionSource);
    const range=i.portionSource?.kind==="range"?i.portionSource:undefined;
    if(range)varied++;
    low=add(low,mul(factor,range?nonnegative(range.low):actual));
    high=add(high,mul(factor,range?nonnegative(range.high):actual));known++;
  }
  return known&&varied?{low,high,missing,varied}:null;
}
export function validateDrink(d:DrinkInput):DrinkInput {
  assertDate(d.date);mealCategory(d.time);
  if(!["water","other"].includes(d.kind))throw new Error("Jenis minuman tidak valid.");
  return {date:d.date,time:d.time,name:bounded(d.name,"Nama minuman",150),kind:d.kind,volumeMl:d.volumeMl===""?"":quantity(d.volumeMl,"100000",false)};
}
export function hydration(drinks:readonly DrinkInput[],basis:TargetInput["hydrationBasis"]) {
  const relevant=drinks.filter(x=>basis==="allDrinkVolume"||x.kind==="water");
  let sum=ZERO,known=0,missing=0;
  for(const d of relevant){if(d.volumeMl==="")missing++;else {sum=add(sum,nonnegative(d.volumeMl));known++;}}
  return {value:known?sum:null,missing,known};
}
export function validateTarget(t:TargetInput):TargetInput {
  assertDate(t.effectiveDate);
  if(!["waterOnly","allDrinkVolume"].includes(t.hydrationBasis)||!t.values||typeof t.values!=="object"||Array.isArray(t.values))throw new Error("Target tidak valid.");
  const values:TargetInput["values"]={};
  for(const [k,v] of Object.entries(t.values)){
    if(!TARGET_KEYS.includes(k as TargetKey)||typeof v!=="string")throw new Error("Target tidak valid.");
    if(v!=="")values[k as TargetKey]=quantity(v,"100000",k==="addedSugar");
  }
  return {effectiveDate:t.effectiveDate,hydrationBasis:t.hydrationBasis,values};
}
export function targetForDate(targets:readonly TargetRecord[],date:string):TargetRecord|undefined {
  return targets.filter(t=>t.effectiveDate<=date).sort((a,b)=>b.effectiveDate.localeCompare(a.effectiveDate)||b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id))[0];
}
export function progress(value:Rational|null,target:string|undefined) {
  if(value===null||target===undefined)return null;
  const t=nonnegative(target);if(cmp(t,ZERO)===0)return null;
  // Only presentation ratios use floating point.
  const ratio=Number(value.n)/Number(value.d)/(Number(t.n)/Number(t.d));
  return Number.isFinite(ratio)?Math.max(0,Math.min(100,ratio*100)):null;
}

// Local wall-clock minutes in Asia/Jakarta. A pause belongs to one journal date.
export function minutesAt(time:string){
  mealCategory(time);
  return Number(time.slice(0,2))*60+Number(time.slice(3));
}
export function scheduleParts(value:string){
  const [kind,at,start,end,...extra]=value.split("|");
  if(extra.length||!["off","water","review"].includes(kind))throw Error("Jadwal tidak valid.");
  [at,start,end].forEach(minutesAt);
  return {kind,at,start,end};
}
export function reminderDue(schedule:string,date:string,time:string,pause:string){
  const {kind,at,start,end}=scheduleParts(schedule);
  const now=minutesAt(time),a=minutesAt(start),b=minutesAt(end);
  const quiet=(t:number)=>a<b?t>=a&&t<b:a>b&&(t>=a||t<b);
  const due=pause.startsWith(date+"|")?Number(pause.split("|")[1]):minutesAt(at);
  return kind!=="off"&&!quiet(now)&&!quiet(due)&&now>=due&&now<due+30?kind:null;
}
export function dayRange(meals:readonly MealInput[],code:Nutrient){
  return meals.length?mealScenario({...meals[0],items:meals.flatMap(m=>m.items)},code):null;
}

export type WeeklyMetric=typeof MAIN_CODES[number]|"water";
type TrendInput={
  meals:readonly MealInput[];
  drinks:readonly DrinkInput[];
  reviews:readonly {date:string;status:Review}[];
};

// Dates are already Jakarta journal days. UTC arithmetic only shifts calendar labels.
export function weeklyInsights(data:TrendInput,end:string,code:WeeklyMetric){
  const anchor=Date.parse(assertDate(end)+"T00:00:00Z");
  const reviewed=new Set(data.reviews.filter(r=>r.status==="complete").map(r=>r.date));
  return Array.from({length:4},(_,week)=>{
    let total=ZERO,count=0,estimated=false;
    const days=Array.from({length:7},(_,i)=>{
      const date=new Date(anchor-(7*week+6-i)*86400000).toISOString().slice(0,10);
      if(!reviewed.has(date))return {date,status:"review" as const};
      let value:Rational|null=null,approx=false;
      if(code==="water"){
        // Keep a single definition even if the user's hydration target changes.
        const w=hydration(data.drinks.filter(d=>d.date===date),"waterOnly");
        if(!w.missing)value=w.value;
      }else{
        const meals=data.meals.filter(m=>m.date===date);
        const s=mealSummary(meals,code);
        if(s.state==="complete"){
          value=s.value;
          approx=s.estimated||!!dayRange(meals,code);
        }
      }
      if(!value)return {date,status:"missing" as const};
      total=add(total,value);
      count++;
      estimated ||= approx;
      return {date,status:"included" as const,value,approx};
    });
    return {days,start:days[0].date,end:days[6].date,count,estimated,
      mean:count?div(total,decimal(String(count))):null};
  });
}

export function weeklyDirection(weeks:ReturnType<typeof weeklyInsights>){
  const [a,b]=weeks;
  if(!a?.mean||!b?.mean||a.count!==7||b.count!==7||a.estimated||b.estimated)return null;
  return cmp(a.mean,b.mean);
}
