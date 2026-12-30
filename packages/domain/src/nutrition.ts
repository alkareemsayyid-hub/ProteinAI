import { decimal, nonnegative, add, mul, div, cmp, format, ZERO, type Rational } from "./decimal.ts";
export const NUTRIENTS = {
  energy:"kcal",protein:"g",carbs:"g",fat:"g",addedSugar:"g",totalSugar:"g",
  fiber:"g",saturatedFat:"g",sodium:"mg",cholesterol:"mg",
  calcium:"mg",iron:"mg",potassium:"mg",magnesium:"mg",zinc:"mg",phosphorus:"mg",vitaminA:"µg",vitaminC:"mg",vitaminD:"µg",vitaminB12:"µg",folate:"µg",thiamin:"mg",riboflavin:"mg",niacin:"mg",vitaminB6:"mg",vitaminE:"mg",vitaminK:"µg"
} as const;
export type Nutrient=keyof typeof NUTRIENTS;
export type Evidence="label"|"reference"|"estimated"|"unknown";
export type BasisUnit="g"|"ml"|"serving"|"package";
export type SourceSnapshot=Readonly<{
  id:string;version:string;sourceValue:string|null;code:Nutrient;unit:typeof NUTRIENTS[Nutrient];
  basisAmount:string;basisUnit:BasisUnit;condition:string;evidence:Evidence;assumption:string;
}>;
export type Portion=Readonly<{ amount:string;unit:BasisUnit }>;
export type NutrientValue=Readonly<{ code:Nutrient; value:Rational|null; evidence:Evidence; source:SourceSnapshot; portion:Portion }>;
export function calculate(source: SourceSnapshot, portion: Portion, preciseAmount?:Rational):NutrientValue {
  if(!Object.hasOwn(NUTRIENTS,source.code)||NUTRIENTS[source.code]!==source.unit)throw new Error("UNIT_MISMATCH");
  if(!["g","ml","serving","package"].includes(source.basisUnit)||portion.unit!==source.basisUnit)throw new Error("BASIS_MISMATCH");
  if(!source.id||!source.version||!source.condition||!["label","reference","estimated","unknown"].includes(source.evidence))throw new Error("MISSING_PROVENANCE");
  const stated=nonnegative(portion.amount),amount=preciseAmount??stated,basis=nonnegative(source.basisAmount);
  if(amount.n<0n||amount.d<=0n)throw new Error("INVALID_PORTION");
  if(cmp(basis,ZERO)<=0)throw new Error("NONPOSITIVE_BASIS");
  if((source.sourceValue===null)!==(source.evidence==="unknown"))throw new Error("EVIDENCE_MISMATCH");
  const value=source.sourceValue===null?null:div(mul(nonnegative(source.sourceValue),amount),basis);
  return {code:source.code,value,evidence:source.evidence,source:{...source},portion:{...portion}};
}
export type Item=Readonly<{id:string; name:string; nutrients:readonly NutrientValue[]}>;
export type Summary=Readonly<{code:Nutrient; value:Rational|null; unknownItemIds:string[]; estimated:boolean; state:"empty"|"unknown"|"partial"|"complete"}>;
export function summarize(items:readonly Item[],code:Nutrient):Summary {
  const seen=new Set<string>();let total=ZERO,known=0,estimated=false;const unknownItemIds:string[]=[];
  for(const item of items){
    if(seen.has(item.id))throw new Error("DUPLICATE_ITEM");seen.add(item.id);
    const values=item.nutrients.filter(v=>v.code===code);
    if(values.length>1)throw new Error("DUPLICATE_NUTRIENT");
    const v=values[0];
    if(!v||v.value===null){unknownItemIds.push(item.id);continue;}
    total=add(total,v.value);known++;estimated ||= v.evidence==="estimated";
  }
  return {code,value:known?total:null,unknownItemIds,estimated,state:items.length===0?"empty":known===0?"unknown":unknownItemIds.length?"partial":"complete"};
}
export function servingPortion(packFraction:string,servingsPerPack:string):Portion{
  const p=nonnegative(packFraction),s=nonnegative(servingsPerPack);
  if(cmp(s,ZERO)<=0)throw new Error("INVALID_SERVINGS");
  // All source input precision is bounded at six decimals; exact product is formatted
  // only if representable at that precision, otherwise return for explicit quantity input.
  const x=mul(p,s),scale=1_000_000n;
  if((x.n*scale)%x.d!==0n)throw new Error("PORTION_PRECISION");
  const scaled=x.n*scale/x.d;
  return {amount:(scaled/scale).toString()+"."+(scaled%scale).toString().padStart(6,"0"),unit:"serving"};
}
export function drinkVolume(capacityMl:string,fraction:string):Rational {
  const f=nonnegative(fraction);if(cmp(f,decimal("1"))>0)throw new Error("INVALID_FRACTION");
  return mul(nonnegative(capacityMl),f);
}
