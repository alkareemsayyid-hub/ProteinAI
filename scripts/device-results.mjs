// Print a blank JSON worksheet, or check an offline worksheet without uploading it.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const gates=["offlineRestart","keyboard","screenReader","rotation","backupRestore","updatePreservesHistory","cameraDenied","noExternalRequests","standaloneInstall"];
const limits={openMs:3000,saveMs:1000,heavyStatusMs:1000};
const file=process.argv[2];
if(!file){
  console.log(JSON.stringify({bundleSha256:"",device:"",os:"",browserVersion:"",syntheticMeals:1000,
    checks:Object.fromEntries([...gates,"liveHeaders"].map(k=>[k,null])),
    timings:Object.fromEntries(Object.keys(limits).map(k=>[k,Array(30).fill(null)]))},null,2));
}else{
  const r=JSON.parse(readFileSync(file,"utf8").replace(/^\uFEFF/,""));
  assert.match(r.bundleSha256,/^[a-f0-9]{64}$/);
  for(const k of ["device","os","browserVersion"])assert(typeof r[k]==="string"&&r[k].trim(),k);
  assert.equal(r.syntheticMeals,1000);
  let ok=true;
  // Signed-in network inspection is required on Windows. Explicit failures on either device block release.
  const needLiveHeaders = /windows\s*11/i.test(r.os) || r.checks.liveHeaders != null;
  const required = needLiveHeaders ? [...gates,"liveHeaders"] : gates;
  for(const key of required)if(r.checks[key]!==true){ok=false;console.error("Pending or failed",key);}
  for(const [key,max] of Object.entries(limits)){
    const values=r.timings[key];
    assert(Array.isArray(values)&&values.length===30&&values.every(v=>Number.isFinite(v)&&v>0),key+" needs 30 positive measurements");
    const p95=values.toSorted((a,b)=>a-b)[28];
    console.log(key,"p95",p95,"ms",p95<=max?"PASS":"FAIL");
    if(p95>max)ok=false;
  }
  if(!ok)process.exitCode=1;
}
