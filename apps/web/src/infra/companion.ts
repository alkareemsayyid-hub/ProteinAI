import {db,type ProteinDB,type CompanionJob,type MediaRow} from "./db.ts";
import {catalogById,catalogItem} from "../../../../packages/domain/src/catalog.ts";
import {CATALOG_RELEASE} from "../../../../packages/domain/src/catalog-data.ts";
import {assertJob,assertShape,canonical,checkWindow,hex,jobDigest,JOB_TTL,sha256,base64url,validateProposal,type Candidate,type Job,type OwnerType,type Result,type Identity,type Media} from "../../../../packages/contracts/companion.ts";
import {decryptEnvelope,encryptEnvelope} from "../../../../packages/contracts/envelope.ts";

const backwards=(j:CompanionJob,at:number)=>at+5*60_000<(j.lastSeenAt??Date.parse(j.createdAt));
const ownerKey=(type:OwnerType,id:string)=>type+":"+id;
const ownerTable=(d:ProteinDB,type:OwnerType)=>type==="meal"?d.meals:d.analyses;
export const candidateFor=(id:string):Candidate=>{
 const f=catalogById(id);if(!f)throw Error("Referensi tidak tersedia.");
 return {foodRefId:id,displayName:f.name,condition:f.condition.slice(0,80),sourceVersion:CATALOG_RELEASE};
};
export function resolveCandidate(id:string,version=CATALOG_RELEASE){if(version!==CATALOG_RELEASE)throw Error("Versi katalog berubah; gunakan pekerjaan baru.");const f=catalogById(id);if(!f)throw Error("Referensi tidak tersedia.");return catalogItem(f,crypto.randomUUID());}
async function assertOwner(d:ProteinDB,type:OwnerType,id:string,revision:number){
 const owner=await ownerTable(d,type).get(id);
 if(!owner||owner.revision!==revision||("convertedMealId" in owner&&owner.convertedMealId))throw Error("Catatan berubah atau tidak tersedia. Buat pekerjaan baru.");
}
const identity=(j:Identity):Identity=>({protocolVersion:j.protocolVersion,jobId:j.jobId,ownerId:j.ownerId,ownerType:j.ownerType,baseRevision:j.baseRevision,nonce:j.nonce,inputDigest:j.inputDigest,createdAt:j.createdAt,expiresAt:j.expiresAt});
type JobRequest={ownerType:OwnerType;ownerId:string;baseRevision:number;text:string;candidateIds:string[]};
type VisualRequest=JobRequest&{mediaIds:string[]};
const sameOwner=(m:MediaRow|undefined,request:JobRequest,at:number)=>!!m&&m.ownerType===request.ownerType&&m.ownerId===request.ownerId&&m.role==="food"&&m.expiresAt>at;
export async function exportTextJob(request:JobRequest,passphrase:string,d=db,at=Date.now()){
 if(!request.text.trim())throw Error("Teks tidak boleh kosong.");
 return exportJob(request,"interpret_text",[],passphrase,d,at);
}
export async function exportVisualJob(request:VisualRequest,passphrase:string,d=db,at=Date.now()){
 if(!request.mediaIds.length||request.mediaIds.length>5||new Set(request.mediaIds).size!==request.mediaIds.length||!request.candidateIds.length)throw Error("Pilih 1–5 foto makanan dari catatan ini dan minimal satu kandidat referensi.");
 const rows=await d.media.bulkGet(request.mediaIds);
 if(rows.some(m=>!sameOwner(m,request,at)))throw Error("Foto bukan milik catatan ini, bukan makanan, atau kedaluwarsa.");
 return exportJob({...request,text:""},"recognize_food",rows as MediaRow[],passphrase,d,at);
}
async function exportJob(request:JobRequest,kind:"interpret_text"|"recognize_food",rows:MediaRow[],passphrase:string,d:ProteinDB,at:number){
 if(request.text.length>4000||request.candidateIds.length>30||new Set(request.candidateIds).size!==request.candidateIds.length)throw Error("Teks atau referensi tidak valid.");
 const {ownerType,ownerId,baseRevision}=request;
 const budget=await d.questionBudgets.get(ownerKey(ownerType,ownerId));const remaining=3-(budget?.keys.length??0);
 const expiry=Math.min(at+JOB_TTL,...rows.map(m=>m.expiresAt));
 const media:Media[]=await Promise.all(rows.map(async(m,index)=>{
  const bytes=new Uint8Array(await m.blob.arrayBuffer());
  const b64=base64url(bytes).replaceAll("-","+").replaceAll("_","/");
  return {id:m.id,role:index===0?"main":"angle",mime:"image/jpeg",contentB64:b64+"=".repeat((4-b64.length%4)%4),sha256:await sha256(bytes),createdAt:new Date(m.expiresAt-JOB_TTL).toISOString(),expiresAt:new Date(m.expiresAt).toISOString()};
 }));
 const base:Omit<Job,"inputDigest">={type:"job",protocolVersion:1,jobId:crypto.randomUUID(),ownerType,ownerId,baseRevision,nonce:hex(crypto.getRandomValues(new Uint8Array(16))),createdAt:new Date(at).toISOString(),expiresAt:new Date(expiry).toISOString(),payload:{kind,text:request.text.trim(),media,candidateRefs:request.candidateIds.map(candidateFor),validatedFacts:(budget?.keys??[]).map(k=>({factId:crypto.randomUUID(),kind:"context" as const,text:"already_asked:"+k,sourceRef:"clarification-budget"})),remainingQuestions:remaining,catalogVersion:CATALOG_RELEASE}};
 const j:Job={...base,inputDigest:await jobDigest(base)};await assertJob(j,at);
 const encrypted=await encryptEnvelope(j,passphrase,"job");
 await d.transaction("rw",[d.meals,d.analyses,d.jobs,d.questionBudgets,d.media],async()=>{
  await assertOwner(d,ownerType,ownerId,baseRevision);const checkedAt=Math.max(at,Date.now());checkWindow(j.createdAt,j.expiresAt,checkedAt);
  for(const selected of rows){const m=await d.media.get(selected.id);if(!sameOwner(m,request,checkedAt)||m!.expiresAt!==selected.expiresAt)throw Error("Foto berubah atau kedaluwarsa; pilih ulang.");}
  const current=await d.questionBudgets.get(ownerKey(ownerType,ownerId));
  if(canonical(current?.keys??[])!==canonical(budget?.keys??[]))throw Error("Anggaran klarifikasi berubah. Ulangi ekspor.");
  const jobs=await d.jobs.where("[ownerType+ownerId]").equals([ownerType,ownerId]).toArray();
  if(jobs.some(x=>backwards(x,at)))throw Error("Jam perangkat mundur. Perbaiki waktu sebelum membuat pekerjaan baru.");
  if(jobs.some(x=>x.state==="pending"&&Date.parse(x.expiresAt)>at))throw Error("Masih ada pekerjaan menunggu. Batalkan dulu jika paket lama hilang.");
  await d.jobs.add({...identity(j),kind:j.payload.kind,candidateIds:request.candidateIds,catalogVersion:CATALOG_RELEASE,mediaIds:rows.map(m=>m.id),remainingQuestions:remaining,lastSeenAt:at,state:"pending"});
 });
 return {jobId:j.jobId,encrypted,expiresAt:j.expiresAt};
}
export async function importResult(encrypted:string,passphrase:string,d=db,clock?:number){
 const r=assertShape<Result>("result",await decryptEnvelope(encrypted,passphrase,"result"));
 const at=clock??Date.now();checkWindow(r.createdAt,r.expiresAt,at);
 return d.transaction("rw",[d.jobs,d.questionBudgets,d.meals,d.analyses,d.media],async()=>{
  const j=await d.jobs.get(r.jobId);
  if(!j||j.state!=="pending")throw Error("Paket tidak punya pekerjaan aktif (salah perangkat, sudah diimpor, dibatalkan, atau kedaluwarsa).");
  if(canonical(identity(j))!==canonical(identity(r)))throw Error("Identitas, revisi atau hash paket tidak cocok.");
  if(backwards(j,at))throw Error("Jam perangkat mundur. Perbaiki waktu sebelum mengimpor.");checkWindow(j.createdAt,j.expiresAt,at);await assertOwner(d,j.ownerType,j.ownerId,j.baseRevision);
  if(j.kind==="recognize_food")for(const id of j.mediaIds){const m=await d.media.get(id);if(!sameOwner(m,{...j,text:"",candidateIds:j.candidateIds},at))throw Error("Foto tidak lagi tersedia; hasil visual ditolak.");}
  const key=ownerKey(j.ownerType,j.ownerId),budget=await d.questionBudgets.get(key),asked=budget?.keys??[];
  const p=validateProposal(r.proposal,j.candidateIds,j.mediaIds,Math.min(j.remainingQuestions,3-asked.length),asked,j.kind);
  if(j.catalogVersion!==CATALOG_RELEASE)throw Error("Versi katalog berubah; buat pekerjaan baru.");p.candidates.forEach(x=>candidateFor(x.foodRefId)); // verify current catalog still contains reference
  await d.jobs.update(j.jobId,{state:p.status==="failed"?"failed":"proposed",result:r,lastSeenAt:Math.max(j.lastSeenAt??0,at)});
  if(p.questions.length)await d.questionBudgets.put({ownerKey:key,keys:[...asked,...p.questions.map(q=>q.questionKey)]});
  return r.jobId;
 });
}
export async function cancelJob(id:string,d=db){
 await d.transaction("rw",d.jobs,async()=>{const job=await d.jobs.get(id);if(!job||!["pending","proposed","failed"].includes(job.state))throw Error("Pekerjaan tidak aktif.");await d.jobs.update(id,{state:"cancelled",result:undefined});});
}
export async function purgeJobs(d=db,at=Date.now()){
 await d.jobs.where("expiresAt").belowOrEqual(new Date(at).toISOString()).filter(x=>!["expired","stale","cancelled"].includes(x.state)).modify(j=>{j.state="expired";delete j.result;});
 await d.jobs.where("state").anyOf(["pending","proposed","failed"]).filter(j=>at>(j.lastSeenAt??Date.parse(j.createdAt))+60_000).modify(j=>{j.lastSeenAt=at;});
 // Metadata retained only seven additional days to explain failures, no payload.
 await d.jobs.where("expiresAt").below(new Date(at-7*24*60*60*1000).toISOString()).delete();
}
export async function listJobs(d=db,at=Date.now()):Promise<CompanionJob[]>{
 return (await d.jobs.toArray()).map(j=>Date.parse(j.expiresAt)<=at?{...j,state:"expired" as const,result:undefined}:backwards(j,at)&&["pending","proposed","failed"].includes(j.state)?{...j,state:"clock-invalid" as const,result:undefined}:j).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}
