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
