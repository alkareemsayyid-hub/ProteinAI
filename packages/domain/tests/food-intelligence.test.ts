import test from "node:test";
import assert from "node:assert/strict";
import {parseLabel} from "../src/label.ts";
import {catalogCount, catalogItem, searchCatalog, suggestCatalogFromText} from "../src/catalog.ts";
import {snapshot,validateMeal,type MealInput,mealSummary} from "../src/journal.ts";
import {format} from "../src/decimal.ts";
const label="INFORMASI NILAI GIZI\nTakaran saji 30 g\n3 sajian per kemasan\nJumlah per sajian\nEnergi total 150 kkal\nEnergi dari lemak 40 kkal\nLemak total 5 g 8%\nProtein 4 g\nKarbohidrat total 22 g\nGula 6 g\nNatrium 140 mg";
test("Indonesian label: serving basis, decimal, no fat-energy or implied added sugar",()=>{
 const p=parseLabel(label,96);assert.equal(p.basis,"serving");assert.equal(p.servingsPerPack,"3");assert.equal(p.servingSize,"30 g");assert.deepEqual(p.values,{energy:"150",fat:"5",protein:"4",carbs:"22",totalSugar:"6",sodium:"140"});
});
test("explicit added sugar only, comma decimal and a declared zero",()=>{const p=parseLabel("Jumlah per sajian\nGula total 3,5 g\nTermasuk gula tambahan 0 g",99);assert.equal(p.values.totalSugar,"3.5");assert.equal(p.values.addedSugar,"0");});
test("conflict, dual columns, weak confidence and invalid units never silently resolved",()=>{
 assert.equal(parseLabel("Per 100 g\nProtein 3 g\nProtein 8 g").values.protein,undefined);
 assert.deepEqual(parseLabel("Jumlah per sajian\nPer 100 g\nProtein 3 g 10 g").values,{});
 assert.deepEqual(parseLabel(label,65).values,{});
 assert.equal(parseLabel("Jumlah per sajian\nNatrium 1.000 mg").values.sodium,undefined);
 assert.equal(parseLabel("Jumlah per sajian\nProtein 3 g 10").values.protein,undefined);
 assert.equal(parseLabel("Jumlah per sajian\nProtein 8 mg\nNatrium 1.234,5 mg").values.sodium,undefined);
 assert.equal(parseLabel("Jumlah per sajian\nGula total 3 g\nGula tambahan 5 g").values.addedSugar,undefined);
});
test("catalog is real-source data, exact known rice record, no added sugar guess",()=>{
 assert.equal(catalogCount,50);const f=searchCatalog("nasi putih")[0];assert.equal(f.fdcId,"169757");const i=catalogItem(f,"rice");assert.equal(i.amount,"");assert.equal(i.values.energy,"130");assert.equal(i.values.addedSugar,undefined);assert.equal(snapshot(i,"energy").id,"fdc-169757");assert.equal(searchCatalog("ketoprak unicorn").length,0);
 const m:MealInput={name:"Nasi",date:"2026-12-29",time:"12:00",category:"auto",note:"",drink:null,items:[{...i,amount:"150"}]};
 const valid=validateMeal(m);assert.equal(format(mealSummary([valid],"energy").value!,0),"195");assert.equal(mealSummary([valid],"addedSugar").state,"unknown");assert.equal(valid.items[0].origin?.id,i.origin?.id);
});

test("local text candidates use full token aliases and never assume portions",()=>{
 const matched=suggestCatalogFromText("Gw makan nasi putih, telur rebus dan TEMPE.");const ids=matched.map(x=>x.food.id);
 assert.ok(ids.includes("fdc-169757"));assert.ok(ids.includes("fdc-173424"));assert.ok(ids.includes("fdc-172467"));
 assert.equal(suggestCatalogFromText("nasional dan kompetensi").length,0);
 assert.ok(suggestCatalogFromText("ketoprak").length===0);assert.equal(suggestCatalogFromText("Gw tahu jadwal rapat.").length,0);assert.ok(suggestCatalogFromText("tahu goreng").some(x=>x.food.id==="fdc-172451"));
 assert.equal(new Set(ids).size,ids.length);assert.ok(matched.every(x=>catalogItem(x.food,"test").amount===""));
});

import {PORTION_DATA} from "../src/portion-data.ts";
import {portionInGrams,portionOptions,portionNote} from "../src/portions.ts";
test("source portions: USDA rows, explicit count, no guessed unit or weight",()=>{
 assert.equal(PORTION_DATA.length,146);assert.equal(new Set(PORTION_DATA.map(x=>x.foodRefId)).size,49);
 assert.equal(portionInGrams("fdc-169757","85462","1").amount,"158");
 const half=portionInGrams("fdc-169757","85462","0,5");assert.equal(half.amount,"79");assert.deepEqual(half.source,{kind:"household",id:"85462",count:"0.5"});
 assert.equal(portionInGrams("fdc-171015","87774","2").amount,"27.2");assert.equal(portionOptions("missing").length,0);
 assert.throws(()=>portionInGrams("fdc-169757","87774","1"));assert.throws(()=>portionInGrams("fdc-169757","85462","-1"));assert.throws(()=>portionInGrams("fdc-169757","85462","0"));
 const i=catalogItem(searchCatalog("nasi putih")[0],"rice");
 const m:MealInput={name:"Porsi uji",date:"2026-12-29",time:"12:00",category:"auto",note:"",drink:null,items:[{...i,amount:half.amount,portionSource:half.source}]};
 const valid=validateMeal(m);assert.deepEqual(valid.items[0].portionSource,half.source);assert.equal(format(mealSummary([valid],"energy").value!,1),"102.7");assert.equal(mealSummary([valid],"addedSugar").state,"unknown");assert.equal(snapshot(valid.items[0],"energy").evidence,"estimated");assert.match(portionNote("fdc-169757",half.source),/85462/);
 assert.throws(()=>validateMeal({...m,items:[{...m.items[0],amount:"80"}]}));
});
