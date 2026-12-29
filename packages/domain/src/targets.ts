import { add, sub, mul, div, decimal, nonnegative, cmp, ZERO, type Rational } from "./decimal.ts";
// Versioned coefficient table from approved PRD v1.0, scoped to eligible adults.
// Calculation only: never automatically selects activity, applies surplus, or changes journal targets.
const coefficients={male:{inactive:["753.07","-10.83","6.50","14.10"],lowActive:["581.47","-10.83","8.30","14.94"],active:["1004.82","-10.83","6.52","15.91"],veryActive:["-517.88","-10.83","15.61","19.11"]},female:{inactive:["584.90","-7.01","5.72","11.71"],lowActive:["575.77","-7.01","6.60","12.14"],active:["710.25","-7.01","6.54","12.34"],veryActive:["511.83","-7.01","9.07","12.56"]}} as const;
export const EER_VERSION="health-canada-adult-prd-v1";
export type EnergyInput={group:keyof typeof coefficients;activity:keyof typeof coefficients.male;age:string;heightCm:string;weightKg:string;eligibleAdult:boolean};
export function estimateEnergy(input:EnergyInput):{value:Rational;version:string}{
  if(input.eligibleAdult!==true||!Object.hasOwn(coefficients,input.group)||!Object.hasOwn(coefficients[input.group],input.activity))throw new Error("ENERGY_ELIGIBILITY");
  const age=nonnegative(input.age),height=nonnegative(input.heightCm),weight=nonnegative(input.weightKg);
  if(cmp(age,decimal("19"))<0||cmp(age,decimal("120"))>0||cmp(height,ZERO)<=0||cmp(weight,ZERO)<=0)throw new Error("ENERGY_ELIGIBILITY");
  const [k,a,b,c]=coefficients[input.group][input.activity].map(decimal);
  const value=add(add(add(k,mul(a,age)),mul(b,height)),mul(c,weight));
  if(cmp(value,ZERO)<=0)throw new Error("ENERGY_CONFLICT");
  return {value,version:EER_VERSION};
}
export function calculateCarbohydrate(energy:string,protein:string,fat:string):Rational{
  const remainder=sub(sub(nonnegative(energy),mul(decimal("4"),nonnegative(protein))),mul(decimal("9"),nonnegative(fat)));
  if(cmp(remainder,ZERO)<0)throw new Error("MACRO_CONFLICT");
  return div(remainder,decimal("4"));
}
