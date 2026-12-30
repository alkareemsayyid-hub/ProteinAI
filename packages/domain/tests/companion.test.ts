import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {canonical,jobDigest,assertJob,validateProposal,assertShape,type Job,type Proposal} from "../../contracts/companion.ts";
import {encryptEnvelope,decryptEnvelope} from "../../contracts/envelope.ts";
const vector=JSON.parse(readFileSync(new URL("../../contracts/fixtures/interop-vector.json",import.meta.url),"utf8"));
const at=Date.parse(vector.at),j=vector.job as Job;
const proposal:Proposal={status:"partial",observations:[],candidates:[],labelFields:[],questions:[],intent:"ambiguous",unknownReason:"Porsi belum diketahui."};
test("Python fixed AES-GCM vector decrypts with WebCrypto; JCS digest matches",async()=>{
 assert.equal(await jobDigest(j),j.inputDigest);assert.deepEqual(await decryptEnvelope(canonical(vector.envelope),vector.password,"job"),j);await assertJob(j,at);
});
test("randomized envelopes, wrong password, tampered header and tag fail",async()=>{
 const a=await encryptEnvelope(j,vector.password,"job"),b=await encryptEnvelope(j,vector.password,"job");assert.notEqual(a,b);assert.deepEqual(await decryptEnvelope(a,vector.password,"job"),j);
 await assert.rejects(decryptEnvelope(a,"another-password-test","job"));await assert.rejects(decryptEnvelope(a,vector.password,"result"));
 const changed=JSON.parse(a);changed.ciphertext=(changed.ciphertext[0]==="A"?"B":"A")+changed.ciphertext.slice(1);await assert.rejects(decryptEnvelope(JSON.stringify(changed),vector.password,"job"));
 changed.iterations=99999999;await assert.rejects(decryptEnvelope(JSON.stringify(changed),vector.password,"job"));
});
test("job rejects tampered digest, expired, extra props, incompatible media",async()=>{
 await assert.rejects(assertJob({...j,payload:{...j.payload,text:"tampered"}},at),/HASH_MISMATCH/);
 await assert.rejects(assertJob(j,Date.parse(j.expiresAt)),/EXPIRED/);
 await assert.rejects(assertJob({...j,extra:"x"},at),/SCHEMA/);
 const bad={...j,payload:{...j.payload,kind:"recognize_food"}};bad.inputDigest=await jobDigest(bad as Job);await assert.rejects(assertJob(bad,at),/MEDIA_REQUIRED/);
});
test("proposal cannot invent ref, image observation or label on text, cannot exceed budget",()=>{
 assert.throws(()=>validateProposal({...proposal,candidates:[{foodRefId:"unknown",reason:"x",portionBasisHint:""}]},["valid"],[],3,[],"interpret_text"),/REFERENCE/);
 assert.throws(()=>validateProposal({...proposal,observations:[{kind:"visible_food",text:"x",mediaId:null,evidenceNote:"x"}]},[],[],3,[],"interpret_text"),/TEXT_ONLY/);
 const q={questionKey:"portion",kind:"fact",text:"Berapa porsi?"};assert.throws(()=>validateProposal({...proposal,questions:[q]},[],[],0,[],"interpret_text"),/BUDGET/);assert.throws(()=>validateProposal({...proposal,questions:[q]},[],[],3,["portion"],"interpret_text"),/BUDGET/);
 assert.throws(()=>assertShape("proposal",{...proposal,authoritativeCalories:120}),/SCHEMA/);
});
