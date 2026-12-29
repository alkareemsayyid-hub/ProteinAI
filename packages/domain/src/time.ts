export type MealCategory="sarapan"|"siang"|"malam"|"camilan";
export function mealCategory(localTime:string,explicit?:MealCategory):MealCategory {
  if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(localTime))throw new Error("INVALID_TIME");
  if(explicit!==undefined){
    if(!["sarapan","siang","malam","camilan"].includes(explicit))throw new Error("INVALID_CATEGORY");
    return explicit;
  }
  return localTime<"11:00"?"sarapan":localTime<"18:00"?"siang":"malam";
}
export function jakartaDateTime(instant:Date):{localDate:string;localTime:string}{
  if(!Number.isFinite(instant.getTime()))throw new Error("INVALID_INSTANT");
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(instant);
  const p=Object.fromEntries(parts.map(v=>[v.type,v.value]));
  return {localDate:p.year+"-"+p.month+"-"+p.day,localTime:p.hour+":"+p.minute};
}
