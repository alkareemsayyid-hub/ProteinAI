import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import {ProteinDB,saveMeal,saveAnalysis,convertAnalysis,deleteMeal,readAll,exportJournal,restoreJournal} from "../src/infra/db.ts";
import {exportTextJob,importResult,listJobs,cancelJob,purgeJobs,resolveCandidate} from "../src/infra/companion.ts";
import {encryptEnvelope,decryptEnvelope} from "../../../packages/contracts/envelope.ts";
import {JOB_TTL,type Job,type Proposal,type Result} from "../../../packages/contracts/companion.ts";
import type {MealInput} from "../../../packages/domain/src/journal.ts";
const password="fixture-companion-passphrase";
const meal:MealInput={name:"Synthetic",date:"2026-12-30",time:"12:00",category:"auto",note:"",drink:null,items:[{id:"item",name:"Nasi fixture",amount:"100",basisAmount:"100",unit:"g",source:"fixture",condition:"matang",evidence:"estimated",values:{energy:"130"}}]};
const p:Proposal={status:"partial",observations:[],candidates:[{foodRefId:"fdc-169757",reason:"Nasi putih",portionBasisHint:""}],labelFields:[],questions:[],intent:"consume",unknownReason:"Butuh porsi."};
async function fixture(fn:(d:ProteinDB)=>Promise<void>){const d=new ProteinDB("companion-"+crypto.randomUUID());try{await fn(d);}finally{await d.delete();}}
async function makeJob(d:ProteinDB,id:string,type:"meal"|"analysis"="meal",revision=1,at=Date.now()){
 const exported=await exportTextJob({ownerType:type,ownerId:id,baseRevision:revision,text:"Synthetic text private fixture",candidateIds:["fdc-169757"]},password,d,at);
 const j=await decryptEnvelope(exported.encrypted,password,"job") as Job;return j;
}
async function result(j:Job,proposal=p,patch:Partial<Result>={}){
 const {payload,...identity}=j;return encryptEnvelope({...identity,type:"result",runtime:"synthetic test",modelId:"fixture",modelRevision:"test-only",promptVersion:"v1",durationMs:1,proposal,...patch},password,"result");
}
test("text packet remains minimal and proposal never mutates meal; replay and wrong device rejected",()=>fixture(async d=>{
 const m=await saveMeal(meal,"meal",undefined,d);const j=await makeJob(d,m.resultId);assert.equal(j.payload.media.length,0);assert.equal(j.payload.validatedFacts.length,0);assert.equal(j.payload.candidateRefs.length,1);assert.ok(!JSON.stringify(await d.jobs.toArray()).includes("Synthetic text private fixture"));
 const before=await readAll(d);const file=await result(j);await fixture(other=>assert.rejects(importResult(file,password,other)));
 await importResult(file,password,d);assert.deepEqual(await readAll(d),before);assert.equal((await listJobs(d))[0].state,"proposed");assert.equal(resolveCandidate("fdc-169757").amount,"");await assert.rejects(importResult(file,password,d));assert.ok(!Object.hasOwn(await exportJournal(d),"jobs"));
}));
test("stale/cancelled jobs, wrong nonce, and expired result cannot import",()=>fixture(async d=>{
 const m=await saveMeal(meal,"m",undefined,d);const j=await makeJob(d,m.resultId);
 await assert.rejects(importResult(await result(j,p,{nonce:"0".repeat(32)}),password,d));await assert.rejects(importResult(await result(j,p,{ownerId:crypto.randomUUID()}),password,d));await assert.rejects(importResult(await result(j,p,{inputDigest:"0".repeat(64)}),password,d));await assert.rejects(importResult(await result(j,p,{baseRevision:2}),password,d));await assert.rejects(importResult(await result(j),password,d,Date.parse(j.expiresAt)));
 await saveMeal({...meal,note:"correction"},"edit",{id:m.resultId,revision:1},d);assert.equal((await listJobs(d))[0].state,"stale");await assert.rejects(importResult(await result(j),password,d));
 const next=await makeJob(d,m.resultId,"meal",2);await cancelJob(next.jobId,d);await assert.rejects(importResult(await result(next),password,d));await deleteMeal(m.resultId,2,"del",d);assert.equal(await d.jobs.count(),0);
}));
test("question budget persists across jobs and edits; conversion invalidates analysis",()=>fixture(async d=>{
 const a=await saveAnalysis(meal,"analysis",d);const j=await makeJob(d,a.resultId,"analysis");const qs=(["food_identity","portion","preparation"] as const).map(k=>({questionKey:k,kind:"fact" as const,text:"Fixture"}));
 await importResult(await result(j,{...p,questions:qs}),password,d);
 const next=await makeJob(d,a.resultId,"analysis");assert.equal(next.payload.remainingQuestions,0);assert.equal(next.payload.validatedFacts.length,3);
 await assert.rejects(importResult(await result(next,{...p,questions:[{questionKey:"ingredients",kind:"fact",text:"Fixture"}]}),password,d));
 const m=await convertAnalysis(a.resultId,1,meal,"convert",d);assert.equal((await d.questionBudgets.get("meal:"+m.resultId))?.keys.length,3);assert.ok((await listJobs(d)).every(j=>j.state==="stale"));assert.equal((await readAll(d)).meals.length,1);
}));
test("expiry removes result payload and restore invalidates pending jobs",()=>fixture(async d=>{
 const m=await saveMeal(meal,"m",undefined,d);const j=await makeJob(d,m.resultId);await importResult(await result(j),password,d);
 await purgeJobs(d,Date.parse(j.createdAt)+JOB_TTL);assert.equal((await d.jobs.get(j.jobId))?.result,undefined);
 const second=await makeJob(d,m.resultId);const file=await result(second);const backup=await exportJournal(d);await restoreJournal(backup,d);
 assert.equal(await d.jobs.count(),0);assert.equal(await d.questionBudgets.count(),0);await assert.rejects(importResult(file,password,d));
}));

test("clarification keys survive backup and restore without retaining model text",()=>fixture(async d=>{const m=await saveMeal(meal,"m",undefined,d);await d.questionBudgets.put({ownerKey:"meal:"+m.resultId,keys:["portion"]});const backup=await exportJournal(d);await restoreJournal(backup,d);assert.deepEqual((await d.questionBudgets.get("meal:"+m.resultId))?.keys,["portion"]);assert.equal(await d.jobs.count(),0);}));

test("v2 migration keeps journal rows when adding companion stores",async()=>{const {default:Dexie}=await import("dexie");const name="migration-"+crypto.randomUUID();const old=new Dexie(name);old.version(1).stores({meals:"id,date,[date+time],updatedAt",items:"id,mealId",nutrientValues:"id,mealId,itemId,[itemId+code]",drinks:"id,date,mealId",targets:"id,effectiveDate",analyses:"id,createdAt,convertedMealId",processedOps:"id,createdAt",tombstones:"id,kind",dayReviews:"date",settings:"key"});old.version(2).stores({media:"id,[ownerType+ownerId],expiresAt"});const id=crypto.randomUUID();await old.table("meals").add({id,name:"Migration fixture",date:"2026-12-30",time:"12:00",category:"siang",revision:1,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),categoryMode:"auto",note:"",drink:null});old.close();const d=new ProteinDB(name);try{await d.open();assert.equal((await d.meals.get(id))?.name,"Migration fixture");assert.equal(await d.jobs.count(),0);assert.equal(await d.questionBudgets.count(),0);}finally{await d.delete();}});

test("observed backward clock jump blocks result until time corrected",()=>fixture(async d=>{const m=await saveMeal(meal,"clock",undefined,d),at=Date.now();const j=await makeJob(d,m.resultId,"meal",1,at);const file=await result(j);await purgeJobs(d,at+60*60*1000);assert.equal((await listJobs(d,at))[0].state,"clock-invalid");await assert.rejects(importResult(file,password,d,at),/Jam perangkat mundur/);await importResult(file,password,d,at+60*60*1000);assert.equal((await listJobs(d,at+60*60*1000))[0].state,"proposed");}));
