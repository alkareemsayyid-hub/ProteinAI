import Dexie, { type Table } from "dexie";
import { scheduleParts, assertDate, CODES, snapshot, validateMeal, validateDrink, validateTarget, type AnalysisRecord, type DrinkInput, type DrinkRecord, type ItemRow, type MealHead, type MealInput, type MealRecord, type NutrientRow, type Review, type TargetInput, type TargetRecord } from "../../../../packages/domain/src/journal.ts";
import { mealCategory } from "../../../../packages/domain/src/time.ts";

import { QUESTION_KEYS, type Identity, type JobPayload, type Result, type OwnerType } from "../../../../packages/contracts/companion.ts";
export type CompanionJob=Identity&{kind:JobPayload["kind"];lastSeenAt:number;candidateIds:string[];catalogVersion:string;mediaIds:string[];remainingQuestions:number;state:"pending"|"proposed"|"failed"|"cancelled"|"expired"|"stale"|"clock-invalid";result?:Result};
export type QuestionBudget={ownerKey:string;keys:string[]};
type Receipt={id:string;digest:string;resultId:string;revision:number;createdAt:string};
type Tombstone={id:string;kind:"meal"|"drink";revision:number;deletedAt:string};
type DayReview={date:string;status:Review};
type Setting={key:string;value:string};
export type MediaRow={id:string;ownerType:"draft"|"meal"|"analysis";ownerId:string;role:"food"|"label";blob:Blob;expiresAt:number};
export class ProteinDB extends Dexie {
  jobs!:Table<CompanionJob,string>; questionBudgets!:Table<QuestionBudget,string>;
  media!:Table<MediaRow,string>;
  meals!:Table<MealHead,string>; items!:Table<ItemRow,string>; nutrientValues!:Table<NutrientRow,string>;
  drinks!:Table<DrinkRecord,string>; targets!:Table<TargetRecord,string>; analyses!:Table<AnalysisRecord,string>;
  processedOps!:Table<Receipt,string>; tombstones!:Table<Tombstone,string>; dayReviews!:Table<DayReview,string>; settings!:Table<Setting,string>;
  constructor(name="protein-ai-journal"){
    super(name);
    this.version(1).stores({meals:"id,date,[date+time],updatedAt",items:"id,mealId",nutrientValues:"id,mealId,itemId,[itemId+code]",drinks:"id,date,mealId",targets:"id,effectiveDate",analyses:"id,createdAt,convertedMealId",processedOps:"id,createdAt",tombstones:"id,kind",dayReviews:"date",settings:"key"});
    this.version(2).stores({media:"id,[ownerType+ownerId],expiresAt"});
    this.version(3).stores({jobs:"jobId,[ownerType+ownerId],expiresAt,state",questionBudgets:"ownerKey"});
    // New item portion-source variants, no destructive table migration.
    this.version(4).stores({});
  }
}
export const db=new ProteinDB();
const now=()=>new Date().toISOString();
const uuid=()=>crypto.randomUUID();
function stable(v:unknown):string {
  if(v===null||typeof v!=="object")return JSON.stringify(v);
  if(Array.isArray(v))return "["+v.map(stable).join(",")+"]";
  return "{"+Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,val])=>JSON.stringify(k)+":"+stable(val)).join(",")+"}";
}
async function digest(v:unknown):Promise<string>{return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(stable(v))))).map(x=>x.toString(16).padStart(2,"0")).join("");}
function transactionTables(d:ProteinDB){return [d.meals,d.items,d.nutrientValues,d.drinks,d.targets,d.analyses,d.processedOps,d.tombstones,d.dayReviews,d.media,d.jobs,d.questionBudgets];}
async function operation(d:ProteinDB,id:string,payload:unknown,fn:()=>Promise<{resultId:string;revision:number}>){
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id))throw new Error("ID operasi tidak valid.");
  const hash=await digest(payload);
  return d.transaction("rw",transactionTables(d),async()=>{
    const old=await d.processedOps.get(id);
    if(old){if(old.digest!==hash)throw new Error("ID operasi telah dipakai untuk perubahan berbeda.");return {resultId:old.resultId,revision:old.revision};}
    const result=await fn();
    await d.processedOps.add({id,digest:hash,...result,createdAt:now()});
    return result;
  });
}
async function replaceItems(d:ProteinDB,mealId:string,items:MealInput["items"]){
  await d.items.where("mealId").equals(mealId).delete();
  await d.nutrientValues.where("mealId").equals(mealId).delete();
  for(const [position,i] of items.entries()){
    const {values,...rest}=i;
    // Namespaced IDs avoid collisions across distinct meals (including converted analyses).
    const itemId=mealId+"_"+i.id;
    // Same transaction as the audit snapshots. All edits replace the whole row.
    const projected={...rest,id:itemId,mealId,position,sourceValues:Object.fromEntries(
      CODES.flatMap(code=>{const v=snapshot(i,code).sourceValue;return v===null?[]:[[code,v]];})
    )};
    await d.items.add(projected);
    await d.nutrientValues.bulkAdd(CODES.map(code=>({id:itemId+"_"+code,mealId,itemId,code,snapshot:snapshot(i,code)})));
  }
}
async function writeMeal(d:ProteinDB,input:MealInput,id:string,revision:number,createdAt:string){
  const {items,...head}=input;
  const record:MealHead={...head,category:mealCategory(input.time,input.category==="auto"?undefined:input.category),categoryMode:input.category==="auto"?"auto":"explicit",id,revision,createdAt,updatedAt:now()};
  await d.meals.put(record);
  await replaceItems(d,id,items);
  await d.drinks.where("mealId").equals(id).delete();
  if(input.drink)await d.drinks.add({id:"drink_"+id,mealId:id,revision,date:input.date,time:input.time,name:input.name,...input.drink});
  return {resultId:id,revision};
}
type ProjectedItem=ItemRow&{sourceValues?:MealInput["items"][number]["values"]};
function hydrateMeals(heads:MealHead[],rows:ProjectedItem[],nutrients:NutrientRow[]):MealRecord[]{
  const byMeal=new Map<string,ProjectedItem[]>(),byItem=new Map<string,NutrientRow[]>();
  for(const i of rows){const list=byMeal.get(i.mealId)??[];list.push(i);byMeal.set(i.mealId,list);}
  for(const n of nutrients){const list=byItem.get(n.itemId)??[];list.push(n);byItem.set(n.itemId,list);}
  return heads.map(head=>({...head,items:(byMeal.get(head.id)??[]).sort((a,b)=>a.position-b.position).map(row=>{
    const {mealId,id,position,sourceValues,...i}=row;
    if(sourceValues)return {...i,id:id.slice(head.id.length+1),values:sourceValues};
    const values:MealInput["items"][number]["values"]={};
    for(const n of byItem.get(id)??[])if(n.snapshot.sourceValue!==null)values[n.code]=n.snapshot.sourceValue;
    return {...i,id:id.slice(head.id.length+1),values};
  })}));
}
export async function readAll(d=db){
  return d.transaction("r",[...transactionTables(d),d.settings],async()=>{
    const [heads,rows,drinks,targets,reviews,analyses,settings]=await Promise.all([d.meals.toArray(),d.items.toArray(),d.drinks.toArray(),d.targets.toArray(),d.dayReviews.toArray(),d.analyses.toArray(),d.settings.toArray()]);
    // Old journals retain their original snapshot read path until rewritten.
    const nutrients=rows.some((r:ProjectedItem)=>!r.sourceValues)?await d.nutrientValues.toArray():[];
    return {meals:hydrateMeals(heads,rows,nutrients),drinks,targets,reviews,analyses,settings};
  });
}
export type JournalData=Awaited<ReturnType<typeof readAll>>;
export async function saveMeal(input:MealInput,opId:string,existing?:{id:string;revision:number},d=db,draftOwner?:string){
  const valid=validateMeal(input);
  return operation(d,opId,{kind:"meal",valid,existing:existing??null,draftOwner:draftOwner??null},async()=>{
    if(existing){const prev=await d.meals.get(existing.id);if(!prev||prev.revision!==existing.revision)throw new Error("Catatan berubah atau sudah dihapus. Buka kembali detailnya.");
      await invalidateJobs(d,"meal",prev.id);return writeMeal(d,valid,prev.id,prev.revision+1,prev.createdAt);
    }
    const result=await writeMeal(d,valid,uuid(),1,now());if(draftOwner)await moveMedia(d,"draft",draftOwner,"meal",result.resultId);return result;
  });
}
export async function deleteMeal(id:string,revision:number,opId:string,d=db){
  return operation(d,opId,{kind:"deleteMeal",id,revision},async()=>{
    const prev=await d.meals.get(id);if(!prev||prev.revision!==revision)throw new Error("Catatan berubah atau sudah dihapus.");
    await d.jobs.where("[ownerType+ownerId]").equals(["meal",id]).delete();await d.questionBudgets.delete("meal:"+id);await d.media.where("[ownerType+ownerId]").equals(["meal",id]).delete();await d.meals.delete(id);await d.items.where("mealId").equals(id).delete();await d.nutrientValues.where("mealId").equals(id).delete();await d.drinks.where("mealId").equals(id).delete();
    await d.tombstones.put({id,kind:"meal",revision:revision+1,deletedAt:now()});
    return {resultId:id,revision:revision+1};
  });
}
export async function saveAnalysis(input:MealInput,opId:string,d=db,draftOwner?:string){
  const valid=validateMeal(input);
  return operation(d,opId,{kind:"analysis",valid,draftOwner:draftOwner??null},async()=>{
    const id=uuid();await d.analyses.add({id,revision:1,draft:valid,createdAt:now()});if(draftOwner)await moveMedia(d,"draft",draftOwner,"analysis",id);return {resultId:id,revision:1};
  });
}
export async function updateAnalysis(id:string,revision:number,input:MealInput,opId:string,d=db){
 const valid=validateMeal(input);
 return operation(d,opId,{kind:"edit-analysis",id,revision,valid},async()=>{
  const prior=await d.analyses.get(id);
  if(!prior||prior.revision!==revision||prior.convertedMealId)throw Error("Cek gizi berubah atau sudah dicatat.");
  await invalidateJobs(d,"analysis",id);
  await d.analyses.update(id,{draft:valid,revision:revision+1});
  return {resultId:id,revision:revision+1};
 });
}
export async function convertAnalysis(id:string,revision:number,input:MealInput,opId:string,d=db){
  const valid=validateMeal(input);
  return operation(d,opId,{kind:"convert",id,revision,valid},async()=>{
    const a=await d.analyses.get(id);if(!a)throw new Error("Analisis tidak ditemukan.");
    if(a.convertedMealId){const m=await d.meals.get(a.convertedMealId);if(!m)throw new Error("Konsumsi hasil analisis sudah dihapus. Buat catatan baru secara eksplisit.");return {resultId:m.id,revision:m.revision};}
    if(a.revision!==revision)throw new Error("Analisis berubah.");
    const result=await writeMeal(d,valid,uuid(),1,now());
    await invalidateJobs(d,"analysis",id);const budget=await d.questionBudgets.get("analysis:"+id);if(budget)await d.questionBudgets.put({ownerKey:"meal:"+result.resultId,keys:budget.keys});await moveMedia(d,"analysis",id,"meal",result.resultId);await d.analyses.update(id,{convertedMealId:result.resultId,revision:revision+1});return result;
  });
}
export async function saveDrink(input:DrinkInput,opId:string,existing?:{id:string;revision:number},d=db){
  const valid=validateDrink(input);
  return operation(d,opId,{kind:"drink",valid,existing:existing??null},async()=>{
    const prev=existing?await d.drinks.get(existing.id):undefined;
    if(existing&&(!prev||prev.revision!==existing.revision||prev.mealId))throw new Error("Minuman berubah atau merupakan bagian dari makanan.");
    const id=prev?.id??uuid(),revision=(prev?.revision??0)+1;
    await d.drinks.put({...valid,id,revision});return {resultId:id,revision};
  });
}
export async function deleteDrink(id:string,revision:number,opId:string,d=db){
  return operation(d,opId,{kind:"deleteDrink",id,revision},async()=>{
    const prev=await d.drinks.get(id);if(!prev||prev.revision!==revision||prev.mealId)throw new Error("Minuman tidak dapat dihapus di sini.");
    await d.drinks.delete(id);await d.tombstones.put({id,kind:"drink",revision:revision+1,deletedAt:now()});return {resultId:id,revision:revision+1};
  });
}
export async function saveTarget(input:TargetInput,opId:string,d=db){
  const valid=validateTarget(input);
  return operation(d,opId,{kind:"target",valid},async()=>{
    const id=uuid(),prior=await d.targets.where("effectiveDate").equals(valid.effectiveDate).toArray();
    const latest=prior.reduce((ms,t)=>Math.max(ms,Date.parse(t.createdAt)),0);
    await d.targets.add({...valid,id,createdAt:new Date(Math.max(Date.now(),latest+1)).toISOString()});return {resultId:id,revision:1};
  });
}
export async function setReview(date:string,status:Review,d=db){
  assertDate(date);if(!["complete","partial","unreviewed"].includes(status))throw new Error("Status tidak valid.");
  await d.dayReviews.put({date,status});
}
function checkedSetting(key:unknown,value:unknown):Setting {
  if(typeof value!=="string"||value.length>80)throw new Error("Teks tidak valid.");
  if(key==="reminder"){scheduleParts(value);return {key,value};}
  if(key==="pause"&&/^\d{4}-\d{2}-\d{2}\|[0-9]{1,4}$/.test(value)&&Number(value.slice(11))<=1440){assertDate(value.slice(0,10));return {key,value};}
  if(key==="tumblerMl"&&!/^[1-9][0-9]{0,4}$/.test(value))
    throw new Error("Pakai angka bulat positif dalam ml, maksimal 5 digit.");
  if(key==="displayName" || key==="tumblerMl" ||
     (key==="theme"&&["system","light","dark"].includes(value)) ||
     (key==="coachDetail"&&value==="yes"))return {key,value};
  throw new Error("Pengaturan tidak valid.");
}
export async function setSetting(key:string,value:string,d=db){
  await d.settings.put(checkedSetting(key,value));
}

// The portable backup deliberately excludes transient operations and media/model jobs.
// It stores the input/snapshot basis and original IDs, never rounded UI totals.
export type BackupData={schemaVersion:2;createdAt:string;meals:MealRecord[];drinks:DrinkRecord[];targets:TargetRecord[];analyses:AnalysisRecord[];reviews:DayReview[];settings:Setting[];tombstones:Tombstone[];questionBudgets?:QuestionBudget[]};
export async function exportJournal(d=db):Promise<BackupData>{
  return d.transaction("r",[...transactionTables(d),d.settings],async()=>{
    const data=await readAll(d);
    return {schemaVersion:2,createdAt:now(),meals:data.meals,drinks:data.drinks.filter(x=>!x.mealId),targets:data.targets,analyses:data.analyses,reviews:data.reviews,settings:data.settings,tombstones:await d.tombstones.toArray(),questionBudgets:await d.questionBudgets.toArray()};
  });
}
function record(v:unknown):Record<string,unknown>{if(!v||typeof v!=="object"||Array.isArray(v))throw new Error("Data cadangan tidak valid.");return v as Record<string,unknown>;}
function list(v:unknown,max=20000):unknown[]{if(!Array.isArray(v)||v.length>max)throw new Error("Jumlah catatan di luar batas.");return v;}
function backupId(v:unknown):string {if(typeof v!=="string"||!/^[a-zA-Z0-9_-]{1,100}$/.test(v))throw new Error("ID cadangan tidak valid.");return v;}
function timestamp(v:unknown):string{if(typeof v!=="string"||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)throw new Error("Waktu cadangan tidak valid.");return v;}
function revision(v:unknown):number{if(typeof v!=="number"||!Number.isSafeInteger(v)||v<1||v>1e9)throw new Error("Revisi cadangan tidak valid.");return v;}
function distinct<T>(rows:T[],id:(x:T)=>string):T[]{const ids=new Set<string>();for(const r of rows){const k=id(r);if(ids.has(k))throw new Error("ID cadangan duplikat.");ids.add(k);}return rows;}
export function validateBackup(v:unknown):BackupData{
  const raw=record(v);if(raw.schemaVersion!==1&&raw.schemaVersion!==2)throw new Error("Versi cadangan tidak didukung.");
  const meals=distinct(list(raw.meals).map(v=>{
    const r=record(v),mode=r.categoryMode;if(mode!=="auto"&&mode!=="explicit")throw new Error("Jenis kategori cadangan tidak valid.");
    const m=validateMeal({...r,category:mode==="auto"?"auto":r.category} as MealInput);
    const category=mealCategory(m.time,m.category==="auto"?undefined:m.category);
    if(category!==r.category)throw new Error("Kategori cadangan tidak cocok.");
    return {...m,category,categoryMode:mode,id:backupId(r.id),revision:revision(r.revision),createdAt:timestamp(r.createdAt),updatedAt:timestamp(r.updatedAt)} as MealRecord;
  }),m=>m.id);
  const drinks=distinct(list(raw.drinks).map(v=>{const r=record(v);if(r.mealId!==undefined)throw new Error("Minuman terkait harus berasal dari konsumsi.");return {...validateDrink(r as DrinkInput),id:backupId(r.id),revision:revision(r.revision)};}),x=>x.id);
  const linkedIds=new Set(meals.filter(m=>m.drink).map(m=>"drink_"+m.id));
  if(drinks.some(d=>linkedIds.has(d.id)))throw new Error("ID minuman duplikat.");
  const targets=distinct(list(raw.targets).map(v=>{const r=record(v);return {...validateTarget(r as TargetInput),id:backupId(r.id),createdAt:timestamp(r.createdAt)};}),x=>x.id);
  const analyses=distinct(list(raw.analyses).map(v=>{const r=record(v);return {id:backupId(r.id),revision:revision(r.revision),draft:validateMeal(r.draft as MealInput),createdAt:timestamp(r.createdAt),...(r.convertedMealId===undefined?{}:{convertedMealId:backupId(r.convertedMealId)})};}),x=>x.id);
  if(raw.schemaVersion===1&&[...meals,...analyses.map(a=>a.draft)].some(m=>m.items.some(i=>i.portionSource&&i.portionSource.kind!=="household")))throw Error("Jenis porsi memerlukan cadangan versi 2.");
  const reviews=distinct(list(raw.reviews).map(v=>{const r=record(v),date=assertDate(r.date as string),status=r.status as Review;if(!["complete","partial","unreviewed"].includes(status))throw new Error("Status hari tidak valid.");return {date,status};}),x=>x.date);
  const settings=distinct(list(raw.settings,10).map(v=>{const r=record(v);return checkedSetting(r.key,r.value);}),x=>x.key);
  const tombstones=distinct(list(raw.tombstones).map(v=>{const r=record(v);if(r.kind!=="meal"&&r.kind!=="drink")throw new Error("Jenis penghapusan tidak valid.");return {id:backupId(r.id),kind:r.kind,revision:revision(r.revision),deletedAt:timestamp(r.deletedAt)} as Tombstone;}),x=>x.id);
  if(tombstones.some(t=>t.kind==="meal"?meals.some(m=>m.id===t.id):drinks.some(d=>d.id===t.id)))throw new Error("Data aktif bertentangan dengan riwayat penghapusan.");
  const ownerKeys=new Set([...meals.map(m=>"meal:"+m.id),...analyses.map(a=>"analysis:"+a.id)]);
  const questionBudgets=raw.questionBudgets===undefined?[]:distinct(list(raw.questionBudgets).map(v=>{const r=record(v);if(typeof r.ownerKey!=="string"||!ownerKeys.has(r.ownerKey)||!Array.isArray(r.keys)||r.keys.length>3||new Set(r.keys).size!==r.keys.length||r.keys.some(k=>typeof k!=="string"||!(QUESTION_KEYS as readonly string[]).includes(k)))throw Error("Anggaran klarifikasi cadangan tidak valid.");return {ownerKey:r.ownerKey,keys:r.keys as string[]};}),q=>q.ownerKey);
  return {schemaVersion:2,createdAt:timestamp(raw.createdAt),meals,drinks,targets,analyses,reviews,settings,tombstones,questionBudgets};
}
export async function restoreJournal(input:unknown,d=db){
  const data=validateBackup(input);
  await d.transaction("rw",[...transactionTables(d),d.settings],async()=>{
    for(const table of [...transactionTables(d),d.settings])await table.clear();
    for(const m of data.meals){await writeMeal(d,{...m,category:m.categoryMode==="auto"?"auto":m.category},m.id,m.revision,m.createdAt);await d.meals.update(m.id,{updatedAt:m.updatedAt});}
    await d.drinks.bulkAdd(data.drinks);await d.targets.bulkAdd(data.targets);await d.analyses.bulkAdd(data.analyses);await d.dayReviews.bulkAdd(data.reviews);await d.settings.bulkAdd(data.settings);await d.tombstones.bulkAdd(data.tombstones);await d.questionBudgets.bulkAdd(data.questionBudgets??[]);
  });
}

export const MEDIA_TTL=72*60*60*1000;
export async function purgeMedia(d=db,at=Date.now()){return d.media.where("expiresAt").belowOrEqual(at).delete();}
export async function listMedia(ownerType:MediaRow["ownerType"],ownerId:string,d=db,at=Date.now()){
  return d.media.where("[ownerType+ownerId]").equals([ownerType,ownerId]).filter(m=>m.expiresAt>at).toArray();
}
export async function addMedia(ownerId:string,role:MediaRow["role"],blob:Blob,d=db,at=Date.now()){
  if(!["food","label"].includes(role)||blob.type!=="image/jpeg"||blob.size>2*1024*1024||blob.size===0)throw new Error("Foto tidak valid.");
  return d.transaction("rw",d.media,async()=>{
    await purgeMedia(d,at);const rows=await d.media.toArray();
    if(rows.filter(m=>m.ownerType==="draft"&&m.ownerId===ownerId).length>=5)throw new Error("Maksimal lima foto per catatan.");
    if(rows.reduce((n,m)=>n+m.blob.size,blob.size)>200*1024*1024)throw new Error("Penyimpanan foto penuh; hapus foto terlebih dahulu.");
    const row:MediaRow={id:uuid(),ownerType:"draft",ownerId,role,blob,expiresAt:at+MEDIA_TTL};
    await d.media.add(row);return row;
  });
}
async function moveMedia(d:ProteinDB,from:MediaRow["ownerType"],ownerId:string,to:MediaRow["ownerType"],newOwner:string){
  await purgeMedia(d);await d.media.where("[ownerType+ownerId]").equals([from,ownerId]).modify({ownerType:to,ownerId:newOwner});
}
export async function removeMedia(id:string,d=db){await d.transaction("rw",[d.media,d.jobs],async()=>{
 const row=await d.media.get(id);if(!row)return;
 if(row.ownerType!=="draft")await d.jobs.where("[ownerType+ownerId]").equals([row.ownerType,row.ownerId]).filter(j=>j.mediaIds.includes(id)&&["pending","proposed","failed"].includes(j.state)).modify(j=>{j.state="stale";delete j.result;});
 await d.media.delete(id);
});}

async function invalidateJobs(d:ProteinDB,ownerType:OwnerType,ownerId:string){
 await d.jobs.where("[ownerType+ownerId]").equals([ownerType,ownerId]).filter(j=>j.state==="pending"||j.state==="proposed"||j.state==="failed").modify(j=>{j.state="stale";delete j.result;});
}
