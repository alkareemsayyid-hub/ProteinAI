import test from "node:test";
import assert from "node:assert/strict";
import {catalogById,catalogItem} from "../src/catalog.ts";
import {MIXED_DISHES,buildMixedDraft,addedGranulatedSugar,type SlotDecision} from "../src/mixed-dish.ts";
import {weighedPortion,batchPortion,rangePortion} from "../src/portions.ts";
import {mealSummary,mealScenario,snapshot,validateMeal,type MealInput,type ItemInput} from "../src/journal.ts";
import {format,decimal,cmp} from "../src/decimal.ts";
const uid=()=>crypto.randomUUID();
const food=(id:string)=>catalogItem(catalogById("fdc-"+id)!,uid());
const fixture=(items:ItemInput[]):MealInput=>({name:"Synthetic",date:"2026-12-30",time:"12:00",category:"auto",note:"",drink:null,items});
const numeric=(q:ReturnType<typeof mealSummary>,places=2)=>format(q.value!,places);
const setup=(id:string,patch:Record<string,Partial<SlotDecision>>={},fallback:SlotDecision["status"]="excluded")=>MIXED_DISHES.find(t=>t.id===id)!.slots.map(s=>({key:s.key,status:fallback,...patch[s.key]}));
test("all five mixed-dish templates contain unique roles, verified reference IDs and no guessed nutrients or weights",()=>{
 assert.equal(MIXED_DISHES.length,5);
 for(const t of MIXED_DISHES){
  assert.equal(new Set(t.slots.map(s=>s.key)).size,t.slots.length);
  for(const s of t.slots)for(const id of s.candidateIds)assert.ok(catalogById(id));
  const items=buildMixedDraft(t.id,setup(t.id,{},"unknown"),uid);
  assert.equal(items.length,t.slots.length);assert.ok(items.every(i=>i.amount===""&&Object.keys(i.values).length===0&&!i.origin));
  assert.equal(mealSummary([validateMeal(fixture(items))],"energy").state,"unknown");
 }
});
test("no unsupported substitutions: lontong, mixed peanut sauce, instant noodles and syrup",()=>{
 for(const [id,key] of [["ketoprak","ricecake"],["ketoprak","peanuts"],["instant-noodle","pack"],["ice-mix","syrup"]]){
  const t=MIXED_DISHES.find(x=>x.id===id)!;assert.deepEqual(t.slots.find(s=>s.key===key)?.candidateIds,[]);
  const items=buildMixedDraft(id,setup(id,{[key]:{status:"present"}}),uid);
  assert.equal(items.length,1);assert.equal(items[0].amount,"");assert.equal(items[0].values.energy,undefined);
 }
 assert.throws(()=>buildMixedDraft("ketoprak",setup("ketoprak",{ricecake:{status:"present",candidateId:"fdc-169757"}}),uid));
 assert.throws(()=>buildMixedDraft("ketoprak",setup("ketoprak"),uid));
 assert.throws(()=>buildMixedDraft("ketoprak",setup("ketoprak").slice(1),uid));
 assert.throws(()=>buildMixedDraft("ketoprak",setup("ketoprak",{tofu:{status:"unknown",candidateId:"fdc-172451"}}),uid));
});
test("T31 fried tofu oil is not added again; unknown peanut sauce contributes missing data, not zero",()=>{
 const items=buildMixedDraft("ketoprak",setup("ketoprak",{tofu:{status:"present",candidateId:"fdc-172451"},peanuts:{status:"unknown"}}),uid);
 assert.equal(items.length,2);assert.ok(items.every(i=>i.origin?.id!=="fdc-171015"));
 items[0].amount="100";const m=validateMeal(fixture(items));const s=mealSummary([m],"energy");
 assert.equal(s.state,"partial");assert.equal(s.unknownItemIds.length,1);assert.equal(numeric(s,0),items[0].values.energy);
});
test("confirmed sugar ingredient only; natural fruit and unknown syrup are not promoted from total sugar",()=>{
 const items=buildMixedDraft("ice-mix",setup("ice-mix",{fruit:{status:"present",candidateId:"fdc-167765"},syrup:{status:"unknown"},sugar:{status:"present",candidateId:"fdc-169655"}}),uid);
 const fruit=items.find(x=>x.origin?.id==="fdc-167765")!, sugar=items.find(x=>x.origin?.id==="fdc-169655")!;
 fruit.amount="100";sugar.amount="10";assert.equal(fruit.values.addedSugar,undefined);assert.equal(food("169655").values.addedSugar,undefined);
 assert.equal(sugar.values.addedSugar,"99.8");assert.match(sugar.source,/mengonfirmasi gula pasir/);
 const m=validateMeal(fixture(items)),s=mealSummary([m],"addedSugar");
 assert.equal(s.state,"partial");assert.equal(numeric(s),"9.98");assert.equal(s.unknownItemIds.length,2);
 // Energy is counted once through the sugar source, not added again from sugar grams.
 assert.equal(numeric(mealSummary([validateMeal(fixture([sugar]))],"energy")),"38.70");
 assert.equal(addedGranulatedSugar(uid()).amount,"");
});
test("T21 weighed remaining rice: 200 initial minus 50 edible leftover, other dish unaffected",()=>{
 const rice=food("169757"),chicken={...food("171477"),amount:"80"};
 const p=weighedPortion("200","0","50");assert.equal(p.amount,"150");
 const m=validateMeal(fixture([{...rice,amount:p.amount,portionSource:p.source},chicken]));
 assert.equal(m.items[1].amount,"80");assert.equal(numeric(mealSummary([fixture([m.items[0]])],"energy"),0),"195");
 assert.match(snapshot(m.items[0],"energy").assumption,/200 g awal − 0 g tidak termakan − 50 g/);
});
test("T22 gross weight requires measured bones and edible leftovers; never deduct twice",()=>{
 const p=weighedPortion("200","45","15");assert.equal(p.amount,"140");
 assert.throws(()=>weighedPortion("200","","0"));assert.throws(()=>weighedPortion("100","101","0"));
 assert.throws(()=>weighedPortion("100","20","81"));assert.throws(()=>weighedPortion("100","20","80"));
 assert.throws(()=>weighedPortion("100","-1","0"));assert.equal(weighedPortion("100,5","10,25","5,25").amount,"85");
 const i={...food("171477"),amount:p.amount,portionSource:p.source};
 assert.throws(()=>validateMeal(fixture([{...i,amount:"200"}])));assert.throws(()=>validateMeal(fixture([{...i,unit:"ml"}])));
});
test("T24 no automatic shared portion; explicit measured recipe fraction with exact rational nutrition",()=>{
 const p=batchPortion("100","300","100");assert.equal(p.amount,"33.333333");assert.equal(p.exact.n,100n);assert.equal(p.exact.d,3n);
 const i:ItemInput={...food("169757"),values:{energy:"1",protein:"3"},amount:p.amount,portionSource:p.source,evidence:"reference"};
 const m=validateMeal(fixture([i]));const total=mealSummary([m],"energy");
 assert.equal(total.value!.n,1n);assert.equal(total.value!.d,3n);
 assert.equal(numeric(mealSummary([m],"protein")),"1.00");assert.equal(total.estimated,true);
 assert.match(snapshot(m.items[0],"energy").assumption,/hasil matang/);
 assert.throws(()=>batchPortion("100","0","1"));assert.throws(()=>batchPortion("100","300","301"));assert.throws(()=>batchPortion("100","300",""));
 assert.throws(()=>validateMeal(fixture([{...i,amount:"100"}])));
});
test("batch unknown component stays partial while known ingredients share measured fraction",()=>{
 const p=batchPortion("300","900","300"),oil=batchPortion("30","900","300");
 const a={...food("169757"),amount:p.amount,portionSource:p.source},b={...food("171015"),amount:oil.amount,portionSource:oil.source},c={...food("174277"),amount:""};
 const m=validateMeal(fixture([a,b,c])),s=mealSummary([m],"energy");
 assert.equal(s.state,"partial");assert.equal(numeric(s),"218.40");assert.equal(s.unknownItemIds.length,1);
});
test("user range keeps explicit chosen value and conditional subtotal, not a confidence interval",()=>{
 const r=rangePortion("100","125","150","Pembanding yang pernah ditimbang");
 const rice={...food("169757"),amount:r.amount,portionSource:r.source};
 const fixed:ItemInput={...food("173424"),amount:"20",values:{energy:"100"}};
 const missing:ItemInput={...food("174277"),amount:"",name:"Saus belum diukur"};
 const m=validateMeal(fixture([rice,fixed,missing]));const choice=mealSummary([m],"energy"),s=mealScenario(m,"energy")!;
 assert.equal(numeric(choice),"182.50");assert.equal(format(s.low,0),"150");assert.equal(format(s.high,0),"215");assert.deepEqual(s.missing,["Saus belum diukur"]);
 assert.equal(choice.state,"partial");assert.equal(choice.estimated,true);assert.equal(mealScenario(m,"addedSugar"),null);
 assert.match(snapshot(m.items[0],"energy").assumption,/Bukan interval kepastian/);
 assert.throws(()=>rangePortion("100","99","150","why"));assert.throws(()=>rangePortion("100","100","100","why"));assert.throws(()=>rangePortion("0","5","10",""));
 assert.equal(rangePortion("0","5","10","Tidak pasti ada").amount,"5");assert.throws(()=>validateMeal(fixture([{...rice,amount:"126"}])));
});
test("portion kind cannot be injected into label servings or forged with invalid numeric types",()=>{
 const p=batchPortion("100","300","100"),i={...food("169757"),amount:p.amount,portionSource:p.source};
 assert.throws(()=>validateMeal(fixture([{...i,unit:"serving"}])));
 assert.throws(()=>validateMeal(fixture([{...i,portionSource:{...p.source,eatenGrams:100} as any}])));
 assert.throws(()=>validateMeal(fixture([{...i,portionSource:{kind:"invented",amount:"33.333333"} as any}])));
});
test("T28 actual dry-package label and separate egg counted once; packaged total sugar remains unknown for added sugar",()=>{
 const draft=buildMixedDraft("instant-noodle",setup("instant-noodle",{pack:{status:"present"},egg:{status:"present",candidateId:"fdc-173424"}}),uid);
 assert.equal(draft.length,2);
 const pack:ItemInput={...draft[0],unit:"package",basisAmount:"1",amount:"0.5",source:"Synthetic label per dry package, seasoning included",condition:"Dry package, seasoning included",evidence:"label",values:{energy:"400",protein:"8",totalSugar:"15"}};
 const egg={...draft[1],amount:"50"};
 const m=validateMeal(fixture([pack,egg]));assert.equal(numeric(mealSummary([m],"energy")),"277.50");
 assert.equal(mealSummary([m],"addedSugar").state,"unknown");
});
