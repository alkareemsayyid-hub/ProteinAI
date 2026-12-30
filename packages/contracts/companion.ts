// Protocol v1: all numbers are bounded integers; nutrient quantities are strings.
// Strict schema validation without runtime code generation (compatible with CSP).
import schemaImport from "./Companion-Protocol-v1.schema.json" with {type:"json"};
type Schema={ $ref?:string; type?:string; const?:unknown; enum?:unknown[]; oneOf?:Schema[]; anyOf?:Schema[]; format?:string; pattern?:string; minLength?:number; maxLength?:number; minimum?:number; maximum?:number; minItems?:number; maxItems?:number; items?:Schema; required?:string[]; properties?:Record<string,Schema>; additionalProperties?:boolean };
const definitions=(schemaImport.$defs as Record<string,Schema>);
export const PROTOCOL_VERSION=1 as const;
export const MAX_PLAINTEXT=16*1024*1024;
export const JOB_TTL=72*60*60*1000;
export const MAX_FILE=Math.ceil((MAX_PLAINTEXT+16)*4/3)+2048;
export type OwnerType="meal"|"analysis";
export type Candidate={foodRefId:string; displayName:string; sourceVersion:string; condition:string};
export type Fact={factId:string;kind:"user_confirmed_portion"|"user_confirmed_recipe"|"known_label"|"selected_ref"|"context";text:string;sourceRef:string};
export type Media={id:string;role:"main"|"angle"|"label"|"leftover"|"addition";mime:"image/jpeg"|"image/png"|"image/webp";contentB64:string;sha256:string;createdAt:string;expiresAt:string};
export type JobPayload={kind:"interpret_text"|"recognize_food"|"read_label";text:string;media:Media[];candidateRefs:Candidate[];validatedFacts:Fact[];remainingQuestions:number;catalogVersion:string};
export type Identity={protocolVersion:1;jobId:string;ownerId:string;ownerType:OwnerType;baseRevision:number;nonce:string;inputDigest:string;createdAt:string;expiresAt:string};
export type Job=Identity&{type:"job";payload:JobPayload};
export type Observation={kind:"visible_food"|"image_role"|"portion_hint"|"label_text"|"uncertain";text:string;mediaId:string|null;evidenceNote:string};
export type Choice={foodRefId:string;reason:string;portionBasisHint:string};
export type Question={questionKey:string;kind:"fact"|"photo";text:string};
export type LabelField={code:string;value:string|null;unit:string;basis:string;rawText:string;uncertain:boolean;mediaId:string};
export type Proposal={status:"proposed"|"partial"|"failed";observations:Observation[];candidates:Choice[];labelFields:LabelField[];questions:Question[];intent:"consume"|"consult"|"correct"|"none"|"ambiguous";unknownReason:string};
export type Result=Identity&{type:"result";runtime:string;modelId:string;modelRevision:string;promptVersion:string;durationMs:number;proposal:Proposal};
export type Envelope={magic:"protein-ai";envelopeVersion:1;kind:"job"|"result";kdf:"PBKDF2-HMAC-SHA256";iterations:600000;salt:string;cipher:"AES-256-GCM";iv:string;ciphertext:string};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const DATE=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const iso=(v:string)=>DATE.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
function scalarString(s:string){if(!/[\uD800-\uDFFF]/.test(s))return;for(const c of s){const k=c.codePointAt(0)!;if(k>=0xd800&&k<=0xdfff)throw Error("INVALID_UNICODE");}}
export function canonical(v:unknown):string{
 if(v===null||typeof v==="boolean")return JSON.stringify(v);
 if(typeof v==="string"){scalarString(v);return JSON.stringify(v);}
 if(typeof v==="number"&&Number.isSafeInteger(v))return JSON.stringify(v);
 if(Array.isArray(v))return "["+v.map(canonical).join(",")+"]";
 if(v&&typeof v==="object"&&Object.getPrototypeOf(v)===Object.prototype){return "{"+Object.keys(v).sort().map(k=>canonical(k)+":"+canonical((v as Record<string,unknown>)[k])).join(",")+"}";}
 throw Error("INVALID_CANONICAL_VALUE");
}
function check(s:Schema,v:unknown,path:string):void{
 const fail=()=>{throw Error("SCHEMA_INVALID: "+path);};
 if(s.$ref){const key=s.$ref.replace("#/$defs/","");if(!Object.hasOwn(definitions,key))fail();return check(definitions[key],v,path);}
 if(s.anyOf||s.oneOf){let n=0;for(const c of (s.anyOf??s.oneOf)!)try{check(c,v,path);n++;}catch{}if(s.oneOf?n!==1:!n)fail();return;}
 if(Object.hasOwn(s,"const")&&v!==s.const)fail();
 if(s.enum&&!s.enum.includes(v))fail();
 if(s.type==="null"&&v!==null)fail();
 if(s.type==="string"){if(typeof v!=="string")return fail();scalarString(v);const len=/[\uD800-\uDBFF]/.test(v)?[...v].length:v.length;if(s.minLength!==undefined&&len<s.minLength||s.maxLength!==undefined&&len>s.maxLength||s.pattern&&!new RegExp(s.pattern,"u").test(v)||s.format==="uuid"&&!UUID.test(v)||s.format==="date-time"&&!iso(v))fail();}
 if(s.type==="integer"&&(typeof v!=="number"||!Number.isSafeInteger(v)||s.minimum!==undefined&&v<s.minimum||s.maximum!==undefined&&v>s.maximum))fail();
 if(s.type==="boolean"&&typeof v!=="boolean")fail();
 if(s.type==="array"){if(!Array.isArray(v))return fail();if(v.length<(s.minItems??0)||v.length>(s.maxItems??Infinity))fail();if(s.items)v.forEach((x,i)=>check(s.items!,x,path+"["+i+"]"));}
 if(s.type==="object"){if(!v||typeof v!=="object"||Array.isArray(v)||Object.getPrototypeOf(v)!==Object.prototype)return fail();const x=v as Record<string,unknown>;
  for(const k of s.required??[])if(!Object.hasOwn(x,k))fail();
  for(const k of Object.keys(x)){if(s.properties&&Object.hasOwn(s.properties,k))check(s.properties[k],x[k],path+"."+k);else if(s.additionalProperties===false)fail();}
 }
}
export function assertShape<T>(name:"job"|"result"|"envelope"|"proposal",v:unknown):T{check(definitions[name],v,name);return v as T;}
export const encoder=new TextEncoder();
export const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
export async function sha256(bytes:Uint8Array<ArrayBuffer>){return hex(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)));}
export async function jobDigest(v:Omit<Job,"inputDigest">|Job){const {inputDigest:_,...rest}=v as Job;return sha256(encoder.encode(canonical(rest)));}
export function checkWindow(createdAt:string,expiresAt:string,now=Date.now()){
 const c=Date.parse(createdAt),e=Date.parse(expiresAt);
 if(!iso(createdAt)||!iso(expiresAt)||c>now+5*60_000||e<=c||e>c+JOB_TTL||e<=now)throw Error("EXPIRED_OR_INVALID_TIME");
}
export function base64url(bytes:Uint8Array){let out="";for(let i=0;i<bytes.length;i+=0x8000)out+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(out).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");}
export function unbase64url(text:string,max:number):Uint8Array<ArrayBuffer>{
 if(!/^[A-Za-z0-9_-]+$/.test(text)||text.length>Math.ceil(max*4/3)+3)throw Error("INVALID_BASE64");
 const bytes=Uint8Array.from(atob(text.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0));
 if(bytes.length>max||base64url(bytes)!==text)throw Error("INVALID_BASE64");return bytes;
}
export const QUESTION_KEYS=["food_identity","portion","preparation","consumption_intent","label_basis","photo_detail","ingredients"] as const;
const unique=(values:string[])=>new Set(values).size===values.length;
export async function assertJob(value:unknown,now=Date.now()):Promise<Job>{
 const j=assertShape<Job>("job",value);checkWindow(j.createdAt,j.expiresAt,now);
 if(j.inputDigest!==await jobDigest(j))throw Error("HASH_MISMATCH");
 const p=j.payload;
 if(!unique(p.candidateRefs.map(x=>x.foodRefId))||!unique(p.validatedFacts.map(x=>x.factId))||!unique(p.media.map(x=>x.id)))throw Error("DUPLICATE_INPUT");
 if(p.kind==="interpret_text"){if(!p.text.trim()||p.media.length)throw Error("INVALID_TEXT_JOB");}
 else if(!p.media.length)throw Error("MEDIA_REQUIRED");
 if(p.kind==="recognize_food"&&(p.text!==""||!p.candidateRefs.length||p.media[0].role!=="main"||p.media.slice(1).some(m=>m.role!=="angle")))throw Error("INVALID_VISUAL_JOB");
 for(const m of p.media){checkWindow(m.createdAt,m.expiresAt,now);if(Date.parse(m.expiresAt)<Date.parse(j.expiresAt))throw Error("MEDIA_EXPIRES_BEFORE_JOB");const bytes=Uint8Array.from(atob(m.contentB64),c=>c.charCodeAt(0));const magic=m.mime==="image/jpeg"?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:m.mime==="image/png"?bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71:bytes[0]===82&&bytes[1]===73&&bytes[2]===70&&bytes[3]===70&&bytes[8]===87&&bytes[9]===69&&bytes[10]===66&&bytes[11]===80;const b64=base64url(bytes).replaceAll("-","+").replaceAll("_","/");if(!magic||bytes.length>2*1024*1024||m.contentB64!==b64+"=".repeat((4-b64.length%4)%4)||await sha256(bytes)!==m.sha256)throw Error("MEDIA_INVALID");}
 return j;
}
export function validateProposal(value:unknown,refs:readonly string[],mediaIds:readonly string[],remaining:number,asked:readonly string[],kind:JobPayload["kind"]):Proposal{
 const p=assertShape<Proposal>("proposal",value);
 if(!unique(p.candidates.map(x=>x.foodRefId))||p.candidates.some(x=>!refs.includes(x.foodRefId)))throw Error("UNKNOWN_OR_DUPLICATE_REFERENCE");
 if(p.observations.some(x=>x.mediaId!==null&&!mediaIds.includes(x.mediaId))||p.labelFields.some(x=>!mediaIds.includes(x.mediaId)||x.uncertain&&x.value!==null||x.basis==="unknown"&&x.value!==null))throw Error("UNVERIFIED_MEDIA_OR_FIELD");
 if(kind==="interpret_text"&&(p.labelFields.length||p.observations.some(o=>o.mediaId!==null||["visible_food","image_role","label_text"].includes(o.kind))))throw Error("TEXT_ONLY_RESULT");
 if(kind==="recognize_food"&&(p.labelFields.length||p.candidates.some(c=>c.portionBasisHint!=="")||p.observations.some(o=>o.mediaId===null||!["visible_food","image_role","uncertain"].includes(o.kind))||(p.status!=="failed"&&(p.status!=="partial"||p.intent!=="ambiguous"))))throw Error("UNVERIFIED_VISUAL_RESULT");
 if(p.questions.length>remaining||!unique(p.questions.map(x=>x.questionKey))||p.questions.some(x=>asked.includes(x.questionKey)||!(QUESTION_KEYS as readonly string[]).includes(x.questionKey)))throw Error("QUESTION_BUDGET");
 if(p.status==="failed"&&(p.candidates.length||p.questions.length||p.labelFields.length||p.observations.length))throw Error("FAILED_HAS_PROPOSAL");
 return p;
}
