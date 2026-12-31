// Run from repository root with the companion virtual environment active.
import {spawnSync} from "node:child_process";
import {readFileSync,readdirSync,statSync} from "node:fs";
import {strict as assert} from "node:assert";
import {createHash} from "node:crypto";
function run(command,cwd="."){
  console.log("Running",command);
  const p=spawnSync(command,{shell:true,cwd,stdio:"inherit"});
  if(p.error)throw p.error;
  if(p.status!==0)process.exit(p.status??1);
}
assert(Number(process.versions.node.split(".")[0])>=24,"Requires Node 24+");
run("npm run build");
const root="apps/web/dist/";
const read=name=>readFileSync(root+name);
const manifest=JSON.parse(read("manifest.webmanifest"));
assert.equal(manifest.start_url,"./");
assert.equal(manifest.scope,"./");
assert.equal(manifest.display,"standalone");
for(const px of [192,512]){
  const icon=manifest.icons.find(i=>i.sizes===px+"x"+px);
  const bytes=read(icon.src);
  assert.equal(bytes.readUInt32BE(16),px);
  assert.equal(bytes.readUInt32BE(20),px);
}
const sw=read("sw.js").toString();
const shell=JSON.parse(sw.match(/ASSETS=(\[.*?\]), OCR=/)[1]);
const optional=JSON.parse(sw.match(/OCR=(\[.*?\]);/)[1]);
const files=readdirSync(root,{recursive:true}).filter(f=>statSync(root+f).isFile()).map(f=>f.replaceAll("\\","/")).sort();
assert.deepEqual([...shell,...optional].sort(),files.filter(f=>!["sw.js","_headers"].includes(f)));
assert(shell.includes("index.html")&&optional.includes("ocr/ind.traineddata.gz"));
assert(optional.every(f=>f.startsWith("ocr/")));
assert.match(read("_headers").toString(),/connect-src 'self';/);
const hash=createHash("sha256");
for(const f of files){
  assert(!/\.map$|\.proteinbackup$|\.env$|\.gguf$|\.pem$|\.sqlite$|\.zip$/i.test(f),"Unexpected artifact "+f);
  const bytes=read(f);
  assert(bytes.length>0,f);
  hash.update(JSON.stringify([f,bytes.length])).update(bytes);
}
console.log("Bundle SHA-256",hash.digest("hex"),"files",files.length);
run("node --test scripts/candidate.test.mjs scripts/hosting/offline.test.mjs");
run("npm test");
run("python -m unittest discover -s tests","companion");
run("npm run test:e2e");
console.log("Automated checks complete. Review p95 and physical device evidence separately.");
