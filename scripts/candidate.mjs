// Local preparation only. No credentials, deployment, or remote writes.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readdirSync,readFileSync,lstatSync,mkdirSync,copyFileSync,writeFileSync,existsSync,renameSync,mkdtempSync,rmSync} from "node:fs";
import {resolve,dirname,join} from "node:path";
import {spawnSync} from "node:child_process";

const version=JSON.parse(readFileSync("package.json","utf8")).version;
const root=resolve("private-data","candidates",version);
const limit=25*1024*1024;
function files(dir,prefix=""){
  return readdirSync(dir).flatMap(name=>{
    const path=join(dir,name),relative=prefix+name,stat=lstatSync(path);
    assert(!stat.isSymbolicLink(),"Unexpected symlink "+relative);
    if(stat.isDirectory())return files(path,relative+"/");
    assert(stat.isFile(),"Unexpected file type "+relative);
    return [relative];
  });
}
function inventory(dir){
  const names=files(dir).sort();
  const required=["index.html","sw.js","_headers","manifest.webmanifest","release.json","THIRD-PARTY-NOTICES.txt","icon-192.png","icon-512.png","icon.svg","mark.svg"];
  for(const name of required)assert(names.includes(name),"Missing "+name);
  const meta=JSON.parse(readFileSync(join(dir,"release.json"),"utf8"));
  assert.equal(meta.version,version);
  assert.equal(meta.channel,"candidate");
  const sw=readFileSync(join(dir,"sw.js"),"utf8");
  const shell=JSON.parse(sw.match(/ASSETS=(\[.*?\]), OCR=/)[1]);
  const ocr=JSON.parse(sw.match(/OCR=(\[.*?\]);/)[1]);
  assert.deepEqual([...shell,...ocr].sort(),names.filter(n=>!["sw.js","_headers"].includes(n)));
  assert(shell.includes("release.json"));
  assert(ocr.includes("ocr/ind.traineddata.gz"));
  const headers=readFileSync(join(dir,"_headers"),"utf8");
  assert.match(headers,/connect-src 'self';/);
  assert.match(headers,/\/sw\.js\s+Cache-Control: no-cache/);
  assert.match(headers,/X-Robots-Tag: noindex, nofollow/);
  assert(names.length<=1000,"Direct upload file budget exceeded");
  const hash=createHash("sha256");
  const assets=names.map(name=>{
    assert(required.includes(name)||/^assets\/[A-Za-z0-9_.-]+\.(?:js|css|woff2?)$/.test(name)||
      /^ocr\/(?:manifest\.json|[a-z]+\.traineddata\.gz|[A-Za-z0-9_.-]+\.js|LICENSE[A-Za-z0-9_.-]*\.txt)$/.test(name),
      "Unexpected file "+name);
    const bytes=readFileSync(join(dir,name));
    assert(bytes.length>0&&bytes.length<=limit,"Asset size: "+name);
    hash.update(JSON.stringify([name,bytes.length])).update(bytes);
    return {path:name,bytes:bytes.length,sha256:createHash("sha256").update(bytes).digest("hex")};
  });
  return {version,bundleSha256:hash.digest("hex"),fileCount:assets.length,totalBytes:assets.reduce((sum,a)=>sum+a.bytes,0),assets};
}
const cmd=process.argv[2];
function checkedCandidate(){
  const actual=inventory(join(root,"site"));
  const manifest=JSON.parse(readFileSync(join(root,"manifest.json"),"utf8"));
  assert.deepEqual(actual,manifest,"Staged candidate changed");
  return actual;
}
if(cmd==="stage"){
  const dist=resolve("apps/web/dist");
  const manifest=inventory(dist);
  if(existsSync(root)){
    assert.deepEqual(checkedCandidate(),manifest,"Version already staged with different content. Bump the candidate version.");
  }else{
    mkdirSync(dirname(root),{recursive:true});
    const temp=mkdtempSync(join(dirname(root),".staging-"));
    try{
      const site=join(temp,"site");mkdirSync(site);
      for(const {path} of manifest.assets){
        const target=join(site,path);mkdirSync(dirname(target),{recursive:true});
        copyFileSync(join(dist,path),target);
      }
      assert.deepEqual(inventory(site),manifest);
      writeFileSync(join(temp,"manifest.json"),JSON.stringify(manifest,null,2)+"\n",{flag:"wx"});
      renameSync(temp,root);
    }catch(err){if(existsSync(temp))rmSync(temp,{recursive:true,force:true});throw err;}
  }
  console.log("Local candidate (unpublished)",root,manifest.bundleSha256,manifest.fileCount,"files",manifest.totalBytes,"bytes");
}else if(cmd==="verify"){
  const m=checkedCandidate();console.log(m.version,m.bundleSha256,m.fileCount,"files",m.totalBytes,"bytes verified");
}else if(cmd==="worksheets"){
  const m=checkedCandidate();
  const template=spawnSync(process.execPath,["scripts/device-results.mjs"],{encoding:"utf8"});
  assert.equal(template.status,0,template.stderr);
  const blank=JSON.parse(template.stdout);
  const folder=join(root,"worksheets");
  mkdirSync(folder,{recursive:true});
  for(const name of ["infinix","windows"]){
    const path=join(folder,name+".json");
    const sheet={...blank,bundleSha256:m.bundleSha256};
    try{
      writeFileSync(path,JSON.stringify(sheet,null,2)+"\n",{flag:"wx"});
      console.log("Created blank worksheet",path);
    }catch(error){
      if(error.code!=="EEXIST")throw error;
      console.log("Kept existing worksheet",path);
    }
  }
  console.log("Fill in real device details and measurements before running rc:devices.");
}else if(cmd==="devices"){
  const m=checkedCandidate(),reports=process.argv.slice(3);
  assert.equal(reports.length,2,"Provide Windows and Infinix worksheet paths");
  const devices=new Set();
  for(const file of reports){
    const report=JSON.parse(readFileSync(file,"utf8").replace(/^\uFEFF/,""));
    assert.equal(report.bundleSha256,m.bundleSha256,"Worksheet is for a different bundle");
    const device=/infinix.*note\s*30/i.test(report.device)&&/android/i.test(report.os)?"infinix":
      /windows\s*11/i.test(report.os)?"windows":null;
    assert(device&&!devices.has(device),"Expected distinct Infinix Note 30 and Windows 11 evidence");
    devices.add(device);
    const result=spawnSync(process.execPath,["scripts/device-results.mjs",file],{stdio:"inherit"});
    assert.equal(result.status,0,"Device checks incomplete or failed");
  }
  console.log("Both worksheets match staged candidate. Review actual evidence before publication.");
}else throw Error("Use stage, verify, worksheets, or devices");
