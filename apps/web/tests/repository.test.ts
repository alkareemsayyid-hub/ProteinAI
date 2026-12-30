import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import { ProteinDB, readAll, saveMeal, saveAnalysis, convertAnalysis, deleteMeal, saveDrink, deleteDrink, saveTarget, exportJournal, restoreJournal, validateBackup, setSetting } from "../src/infra/db.ts";
import { CODES, mealSummary, targetForDate, hydration, type MealInput } from "../../../packages/domain/src/journal.ts";
import { format } from "../../../packages/domain/src/decimal.ts";
import { encryptBackup, decryptBackup } from "../src/infra/backup.ts";

async function fixture(fn:(d:ProteinDB)=>Promise<void>){const d=new ProteinDB("test-"+crypto.randomUUID());try{await fn(d);}finally{await d.delete();}}
const meal:MealInput={name:"Fixture",date:"2026-12-29",time:"17:30",category:"auto",note:"",drink:null,items:[{id:"item",name:"Synthetic meal",unit:"serving",basisAmount:"1",amount:"1.5",source:"Synthetic label",condition:"Prepared",evidence:"label",values:{energy:"160",protein:"8"}}]};
test("atomic create and replay yields only one meal",()=>fixture(async d=>{const [a,b]=await Promise.all([saveMeal(meal,"op",undefined,d),saveMeal(meal,"op",undefined,d)]);assert.equal(a.resultId,b.resultId);const data=await readAll(d);assert.equal(data.meals.length,1);assert.equal(format(mealSummary(data.meals,"energy").value!,0),"240");assert.equal(await d.nutrientValues.count(),CODES.length);await assert.rejects(saveMeal({...meal,name:"different"},"op",undefined,d));}));
test("check nutrition creates zero consumption; concurrent conversions create one",()=>fixture(async d=>{const a=await saveAnalysis(meal,"a",d);assert.equal((await readAll(d)).meals.length,0);const [x,y]=await Promise.all([convertAnalysis(a.resultId,1,meal,"b",d),convertAnalysis(a.resultId,1,meal,"c",d)]);assert.equal(x.resultId,y.resultId);assert.equal((await readAll(d)).meals.length,1);}));
test("edit moves dates, auto category, and rejects stale revisions",()=>fixture(async d=>{const r=await saveMeal(meal,"a",undefined,d);await saveMeal({...meal,date:"2026-12-28",time:"18:01",items:[{...meal.items[0],amount:"0.5"}]},"b",{id:r.resultId,revision:1},d);await assert.rejects(saveMeal(meal,"c",{id:r.resultId,revision:1},d));const data=await readAll(d);assert.equal(data.meals[0].category,"malam");assert.equal(data.meals[0].date,"2026-12-28");assert.equal(format(mealSummary(data.meals,"energy").value!,0),"80");assert.equal(data.meals[0].revision,2);}));
test("linked beverage counted once, deleted atomically",()=>fixture(async d=>{const r=await saveMeal({...meal,drink:{kind:"other",volumeMl:"250"}},"a",undefined,d);await saveDrink({date:meal.date,time:meal.time,name:"Air putih",kind:"water",volumeMl:"750"},"water",undefined,d);let data=await readAll(d);assert.equal(data.drinks.length,2);assert.equal(format(hydration(data.drinks,"allDrinkVolume").value!,0),"1000");assert.equal(format(hydration(data.drinks,"waterOnly").value!,0),"750");await assert.rejects(deleteDrink("drink_"+r.resultId,1,"cant",d));await deleteMeal(r.resultId,1,"delete",d);data=await readAll(d);assert.equal(data.meals.length,0);assert.equal(data.drinks.length,1);assert.equal(await d.items.count(),0);assert.equal(await d.nutrientValues.count(),0);assert.equal(await d.tombstones.count(),1);}));
test("target create preserves historical version, optional zero sugar",()=>fixture(async d=>{await saveTarget({effectiveDate:"2026-12-29",values:{energy:"2400",addedSugar:"0"},hydrationBasis:"waterOnly"},"a",d);await saveTarget({effectiveDate:"2026-12-30",values:{energy:"2500"},hydrationBasis:"allDrinkVolume"},"b",d);const data=await readAll(d);assert.equal(targetForDate(data.targets,"2026-12-29")?.values.energy,"2400");assert.equal(targetForDate(data.targets,"2026-12-29")?.values.addedSugar,"0");assert.equal(targetForDate(data.targets,"2026-12-30")?.values.energy,"2500");}));
test("encrypted backup and restore with exact values, invalid restore preserves prior data",()=>fixture(async d=>{await saveMeal({...meal,drink:{kind:"other",volumeMl:"250"}},"a",undefined,d);await saveAnalysis(meal,"b",d);await setSetting("theme","dark",d);const source=await exportJournal(d);const password="test-only-long-password";const ciphertext=await encryptBackup(source,password);assert.ok(!ciphertext.includes("Synthetic meal"));await assert.rejects(decryptBackup(ciphertext,"wrong-passphrase"));const modified=JSON.parse(ciphertext);modified.data=(modified.data[0]==="a"?"b":"a")+modified.data.slice(1);await assert.rejects(decryptBackup(JSON.stringify(modified),password));const decoded=await decryptBackup(ciphertext,password);assert.equal(decoded.meals[0].id,source.meals[0].id);
  await fixture(async other=>{await saveMeal({...meal,name:"Previous"},"previous",undefined,other);await assert.rejects(restoreJournal({...decoded,meals:[decoded.meals[0],decoded.meals[0]]},other));assert.equal((await readAll(other)).meals[0].name,"Previous");await restoreJournal(decoded,other);const result=await readAll(other);assert.equal(result.meals[0].id,source.meals[0].id);assert.equal(result.drinks.length,1);assert.equal(result.analyses.length,1);assert.equal(result.settings[0].value,"dark");assert.equal(format(mealSummary(result.meals,"energy").value!,0),"240");});}));
test("explicit category and edits remain explicit",()=>fixture(async d=>{const r=await saveMeal({...meal,category:"camilan"},"a",undefined,d);await saveMeal({...meal,time:"20:00",category:"camilan"},"b",{id:r.resultId,revision:1},d);const x=(await readAll(d)).meals[0];assert.equal(x.category,"camilan");assert.equal(x.categoryMode,"explicit");}));

test("photos are temporary, attached atomically, excluded from backup and removed on delete",()=>fixture(async d=>{
 const {addMedia,listMedia,purgeMedia,MEDIA_TTL}=await import("../src/infra/db.ts");
 const blob=new Blob(["fixture"],{type:"image/jpeg"}),at=Date.now();
 await addMedia("draft","label",blob,d,at);
 const result=await saveAnalysis(meal,"media-analysis",d,"draft");
 assert.equal((await listMedia("draft","draft",d)).length,0);
 assert.equal((await listMedia("analysis",result.resultId,d)).length,1);
 assert.equal((await listMedia("analysis",result.resultId,d,at+MEDIA_TTL)).length,0);
 assert.ok(!Object.hasOwn(await exportJournal(d),"media"));
 const m=await convertAnalysis(result.resultId,1,meal,"media-convert",d);
 assert.equal((await listMedia("meal",m.resultId,d)).length,1);
 await deleteMeal(m.resultId,1,"media-delete",d);
 assert.equal(await d.media.count(),0);
 await addMedia("another","food",blob,d,at);await purgeMedia(d,at+MEDIA_TTL);assert.equal(await d.media.count(),0);
}));

test("mixed portions survive encrypted backup, check-only conversion and correction without duplicate journal entries",()=>fixture(async d=>{
 const {batchPortion,weighedPortion,rangePortion}=await import("../../../packages/domain/src/portions.ts");
 const {mealScenario}=await import("../../../packages/domain/src/journal.ts");
 const batch=batchPortion("100","300","100"),weighed=weighedPortion("200","50","0"),range=rangePortion("10","15","20","fixture");
 const items=[batch,weighed,range].map((p,n)=>({...meal.items[0],id:"portion-"+n,unit:"g" as const,basisAmount:"100",amount:p.amount,portionSource:p.source,values:{energy:"1"},evidence:"reference" as const}));
 const draft={...meal,name:"Synthetic mixed",items};
 const a=await saveAnalysis(draft,"mixed-check",d);assert.equal((await readAll(d)).meals.length,0);
 const m=await convertAnalysis(a.resultId,1,draft,"mixed-convert",d);await convertAnalysis(a.resultId,1,draft,"mixed-replay",d);
 const before=await readAll(d);assert.equal(before.meals.length,1);
 assert.equal(format(mealSummary(before.meals,"energy").value!,12),"1.983333333333");
 assert.equal(format(mealScenario(before.meals[0],"energy")!.low,12),"1.933333333333");
 const ciphertext=await encryptBackup(await exportJournal(d),"synthetic-mixed-passphrase");assert.ok(!ciphertext.includes("ingredientGrams"));
 const decoded=await decryptBackup(ciphertext,"synthetic-mixed-passphrase");
 await fixture(async other=>{
  await restoreJournal(decoded,other);const actual=await readAll(other);assert.equal(actual.meals.length,1);
  assert.deepEqual(actual.meals[0].items.map(i=>i.portionSource),items.map(i=>i.portionSource));
  assert.equal(format(mealSummary(actual.meals,"energy").value!,12),"1.983333333333");
  const forged=structuredClone(decoded);forged.meals[0].items[0].amount="999";
  await assert.rejects(restoreJournal(forged,other));assert.equal((await readAll(other)).meals[0].id,m.resultId);
  await saveMeal({...draft,items:items.map((i,n)=>n===0?{...i,amount:"50",portionSource:undefined}:i)},"mixed-correction",{id:m.resultId,revision:1},other);
  const corrected=await readAll(other);assert.equal(corrected.meals.length,1);
  assert.equal(corrected.meals[0].items[0].portionSource,undefined);assert.equal(format(mealSummary(corrected.meals,"energy").value!,2),"2.15");
 });
}));

test("legacy v1 backup remains importable; new v2 backup rejects unknown future version",()=>fixture(async d=>{
 await saveMeal(meal,"legacy",undefined,d);const previous=await exportJournal(d);
 assert.equal(previous.schemaVersion,2);const old={...previous,schemaVersion:1};
 assert.equal(validateBackup(old).schemaVersion,2);await restoreJournal(old,d);
 assert.equal((await readAll(d)).meals.length,1);assert.equal(format(mealSummary((await readAll(d)).meals,"energy").value!,0),"240");
 await assert.rejects(restoreJournal({...previous,schemaVersion:99},d));assert.equal((await readAll(d)).meals.length,1);
}));

test("Dexie semantic schema v3 → v4 migration preserves old item snapshots and household portions",async()=>{
 const {default:Dexie}=await import("dexie");
 const {catalogById,catalogItem}=await import("../../../packages/domain/src/catalog.ts");
 const {portionInGrams}=await import("../../../packages/domain/src/portions.ts");
 const {snapshot}=await import("../../../packages/domain/src/journal.ts");
 const name="mixed-migration-"+crypto.randomUUID(),old=new Dexie(name);
 old.version(1).stores({meals:"id,date,[date+time],updatedAt",items:"id,mealId",nutrientValues:"id,mealId,itemId,[itemId+code]",drinks:"id,date,mealId",targets:"id,effectiveDate",analyses:"id,createdAt,convertedMealId",processedOps:"id,createdAt",tombstones:"id,kind",dayReviews:"date",settings:"key"});
 old.version(2).stores({media:"id,[ownerType+ownerId],expiresAt"});
 old.version(3).stores({jobs:"jobId,[ownerType+ownerId],expiresAt,state",questionBudgets:"ownerKey"});
 const portion=portionInGrams("fdc-169757","85462","0.5"),i={...catalogItem(catalogById("fdc-169757")!,"rice"),amount:portion.amount,portionSource:portion.source};
 const id=crypto.randomUUID(),stamp=new Date().toISOString();const {items:_,...head}=meal;
 await old.table("meals").add({...head,id,category:"siang",categoryMode:"auto",time:"12:00",revision:1,createdAt:stamp,updatedAt:stamp});
 const {values,...rest}=i,itemId=id+"_"+i.id;
 await old.table("items").add({...rest,id:itemId,mealId:id,position:0});
 await old.table("nutrientValues").bulkAdd(CODES.map(code=>({id:itemId+"_"+code,mealId:id,itemId,code,snapshot:snapshot(i,code)})));old.close();
 const d=new ProteinDB(name);
 try{
  await d.open();assert.equal(d.verno,4);
  const data=await readAll(d);assert.equal(data.meals.length,1);assert.deepEqual(data.meals[0].items[0].portionSource,portion.source);
  assert.equal(format(mealSummary(data.meals,"energy").value!,1),"102.7");
  const backup=await exportJournal(d);await restoreJournal({...backup,schemaVersion:1},d);assert.equal((await readAll(d)).meals[0].items[0].amount,"79");
 }finally{await d.delete();}
});

test("Coach preferences round-trip, invalid restores are atomic and deletion survives reopen",()=>fixture(async d=>{
  await setSetting("tumblerMl","800",d);
  await setSetting("coachDetail","yes",d);
  const snapshot=await exportJournal(d);
  await d.settings.clear();
  await restoreJournal(snapshot,d);
  assert.equal((await d.settings.get("coachDetail"))?.value,"yes");
  for(const [key,value] of [["tumblerMl","0"],["tumblerMl","-1"],["tumblerMl","1.5"],["coachDetail","no"],["chat","secret"]]){
    await assert.rejects(setSetting(key,value,d));
    await assert.rejects(restoreJournal({...snapshot,settings:[{key,value}]},d));
    assert.equal((await d.settings.get("tumblerMl"))?.value,"800");
  }
  await d.settings.delete("tumblerMl");
  d.close();await d.open();
  assert.equal(await d.settings.get("tumblerMl"),undefined);
}));

import {dayRange,reminderDue} from "../../../packages/domain/src/journal.ts";
test("WIB reminders honor quiet hours, expiry, snooze and date rollover",()=>{
  const due=(time:string,pause="",at="19:00")=>reminderDue("review|"+at+"|22:00|06:00","2026-12-30",time,pause);
  assert.equal(due("18:59"),null);
  assert.equal(due("19:00"),"review");
  assert.equal(due("19:30"),null);
  assert.equal(due("22:01","","21:55"),null);
  assert.equal(due("05:15","","05:10"),null);
  assert.equal(due("06:01","","05:55"),null);
  assert.equal(due("19:14","2026-12-30|1155"),null);
  assert.equal(due("19:15","2026-12-30|1155"),"review");
  assert.equal(due("19:15","2026-12-30|1440"),null);
  assert.equal(due("19:15","2026-12-29|1440"),"review");
});
test("reminder preferences validate before restore",()=>fixture(async d=>{
  await setSetting("reminder","water|13:00|21:00|07:00",d);
  await setSetting("pause","2026-12-30|1440",d);
  const snapshot=await exportJournal(d);
  await restoreJournal(snapshot,d);
  for(const value of ["water|25:00|21:00|07:00","review","bad|12:00|12:00|12:00"])
    assert.throws(()=>validateBackup({...snapshot,settings:[{key:"reminder",value}]}));
}));
test("T44 daily bounds include fixed meals and variable portions",()=>{
  const variable:MealInput={...meal,items:[{...meal.items[0],amount:"90",values:{protein:"1"},portionSource:{kind:"range",low:"82",chosen:"90",high:"98",reason:"synthetic"}}]};
  const r=dayRange([meal,variable],"protein")!;
  assert.deepEqual([format(r.low,0),format(r.high,0)],["94","110"]);
});

import {weeklyInsights,weeklyDirection} from "../../../packages/domain/src/journal.ts";
const weeklyDays=Array.from({length:28},(_,i)=>new Date(Date.UTC(2027,0,3-i)).toISOString().slice(0,10));
const reviews=weeklyDays.map(date=>({date,status:"complete" as const}));
const weeklyMeals=weeklyDays.map((date,i)=>({...meal,date,items:[{...meal.items[0],amount:i<7?"2":"1"}]}));
test("T45: divide by eligible days per nutrient and keep missing weeks in place",()=>{
  const data={reviews:reviews.slice(1),drinks:[],meals:weeklyMeals.filter((_,i)=>i<7||i>=14)};
  data.meals[1]={...meal,date:weeklyDays[1],items:[{...meal.items[0],values:{energy:"160"}}]};
  const weeks=weeklyInsights(data,weeklyDays[0],"protein");
  assert.deepEqual(weeks.map(w=>w.count),[5,0,7,7]);
  assert.equal(weeks[0].start,"2026-12-28");
  assert.equal(format(weeks[0].mean!,0),"16");
  assert.equal(weeks[1].mean,null);
  assert.equal(weeklyDirection(weeks),null);
  assert.equal(weeklyInsights(data,weeklyDays[0],"energy")[0].count,6);
});
test("compare only full non-estimated windows and recompute after edits",()=>{
  const data={reviews,meals:weeklyMeals.map(m=>structuredClone(m)),drinks:[]};
  const direction=()=>weeklyDirection(weeklyInsights(data,weeklyDays[0],"protein"));
  assert.equal(direction(),1);
  data.meals[0].items[0].evidence="estimated";
  assert.equal(direction(),null);
  for(const m of data.meals){m.items[0].amount="1";m.items[0].evidence="label";}
  assert.equal(direction(),0);
  data.meals[0].items[0].values.protein="0";
  assert.equal(direction(),-1);
});
test("weekly water excludes other drinks, incomplete volumes and empty dates",()=>{
  const water={name:"Air",date:weeklyDays[0],time:"12:00",kind:"water" as const,volumeMl:"500"};
  const data={reviews,meals:[],drinks:[water,{...water,kind:"other" as const},{...water,date:weeklyDays[1],volumeMl:""}]};
  const w=weeklyInsights(data,weeklyDays[0],"water")[0];
  assert.equal(w.count,1);assert.equal(format(w.mean!,0),"500");
});

test("mixed legacy and projected rows preserve values through edit and restore",()=>fixture(async d=>{
  const a=await saveMeal(meal,"first",undefined,d);
  await saveMeal(meal,"second",undefined,d);
  await d.items.where("mealId").equals(a.resultId).modify(row=>{
    Reflect.deleteProperty(row,"sourceValues");
  });
  const total=async()=>format(mealSummary((await readAll(d)).meals,"energy").value!,0);
  assert.equal(await total(),"480");
  await saveMeal({...meal,items:[{...meal.items[0],amount:"1"}]},"edit",{id:a.resultId,revision:1},d);
  assert.equal(await total(),"400");
  const backup=await exportJournal(d);
  assert.ok(!JSON.stringify(backup).includes("sourceValues"));
  await restoreJournal(backup,d);
  assert.equal(await total(),"400");
}));
