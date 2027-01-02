import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,cpSync,writeFileSync,readFileSync,rmSync,mkdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {spawnSync} from "node:child_process";
const root=resolve(".");
const version=JSON.parse(readFileSync("package.json","utf8")).version;
test("candidate staging and device evidence fail closed",()=>{
  const temp=mkdtempSync(join(tmpdir(),"protein-rc-"));
  const run=(args)=>spawnSync(process.execPath,[join(root,"scripts/candidate.mjs"),...args],{cwd:temp,encoding:"utf8"});
  const success=args=>{const r=run(args);assert.equal(r.status,0,r.stderr);return r.stdout;};
  const failure=args=>assert.notEqual(run(args).status,0);
  try{
    mkdirSync(join(temp,"apps/web"),{recursive:true});
    mkdirSync(join(temp,"scripts"));
    cpSync("package.json",join(temp,"package.json"));
    cpSync("scripts/device-results.mjs",join(temp,"scripts/device-results.mjs"));
    cpSync("apps/web/dist",join(temp,"apps/web/dist"),{recursive:true});
    success(["stage"]);success(["stage"]);success(["verify"]);
    const candidate=join(temp,"private-data/candidates",version);
    const meta=JSON.parse(readFileSync(join(candidate,"manifest.json"),"utf8"));
    const output=join(temp,"host.mjs");
    const hostCheck=script=>spawnSync(process.execPath,[join(root,"scripts/hosting",script),candidate,output],{encoding:"utf8"});
    for(const script of ["build.mjs","verify.mjs"]){
      const result=hostCheck(script);
      assert.equal(result.status,0,result.stderr);
    }
    success(["worksheets"]);
    const blanks=["windows","infinix"].map(name=>join(candidate,"worksheets",name+".json"));
    for(const file of blanks){
      const sheet=JSON.parse(readFileSync(file,"utf8"));
      assert.equal(sheet.bundleSha256,meta.bundleSha256);
      assert.equal(sheet.browserVersion,"");
      assert.equal(sheet.device,"");
      assert.equal(sheet.os,"");
      assert.equal(Object.keys(sheet.checks).length,10);
      assert(Object.values(sheet.checks).every(v=>v===null));
      for(const key of ["openMs","saveMs","heavyStatusMs"])
        assert.deepEqual(sheet.timings[key],Array(30).fill(null));
    }
    failure(["devices",...blanks]);
    const partial=JSON.parse(readFileSync(blanks[0],"utf8"));
    partial.checks.rotation=false;
    writeFileSync(blanks[0],JSON.stringify(partial));
    success(["worksheets"]);
    assert.deepEqual(JSON.parse(readFileSync(blanks[0],"utf8")),partial);
    const worksheet={
      bundleSha256:meta.bundleSha256,device:"Windows QA synthetic",os:"Windows 11",browserVersion:"synthetic",
      syntheticMeals:1000,
      checks:Object.fromEntries(["offlineRestart","keyboard","screenReader","rotation","backupRestore","updatePreservesHistory","cameraDenied","noExternalRequests","standaloneInstall","liveHeaders"].map(k=>[k,true])),
      timings:{openMs:Array(30).fill(500),saveMs:Array(30).fill(500),heavyStatusMs:Array(30).fill(500)}
    };
    const win=join(temp,"w.json"),phone=join(temp,"p.json");
    writeFileSync(win,JSON.stringify(worksheet));
    writeFileSync(phone,JSON.stringify({...worksheet,device:"Infinix Note 30 synthetic",os:"Android synthetic"}));
    success(["devices",win,phone]);
    for(const key of ["liveHeaders","standaloneInstall"]){
      writeFileSync(win,JSON.stringify({...worksheet,checks:{...worksheet.checks,[key]:null}}));
      failure(["devices",win,phone]);
    }
    writeFileSync(win,JSON.stringify(worksheet));
    for(const observed of [null,false]){
      writeFileSync(phone,JSON.stringify({...worksheet,os:"Android",device:"Infinix Note 30 synthetic",
        checks:{...worksheet.checks,liveHeaders:observed}}));
      if(observed===null)success(["devices",win,phone]);
      else failure(["devices",win,phone]);
    }
    failure(["devices",win,win]);
    writeFileSync(phone,JSON.stringify({...worksheet,device:"Infinix Note 30 synthetic",os:"Android synthetic",bundleSha256:"0".repeat(64)}));
    failure(["devices",win,phone]);
    const bad=join(temp,"apps/web/dist/private.txt");
    writeFileSync(bad,"synthetic disallowed asset");
    failure(["stage"]);rmSync(bad);
    const changed=join(candidate,"site/index.html");
    writeFileSync(changed,readFileSync(changed,"utf8")+"changed");
    failure(["verify"]);
    failure(["worksheets"]);
    assert.notEqual(hostCheck("build.mjs").status,0);
  }finally{rmSync(temp,{recursive:true,force:true});}
});
