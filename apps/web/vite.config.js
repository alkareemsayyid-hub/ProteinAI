import { defineConfig } from "vite";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
export default defineConfig({
  base:"./",
  build:{rollupOptions:{output:{manualChunks:{ui:["react","react-dom/client"],database:["dexie"]}}}},
  preview:{headers:{"Content-Security-Policy":"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"}},
  plugins:[{
    name:"protein-static-offline-shell",
    apply:"build",
    closeBundle(){
      const dir=resolve("dist");
      const version=JSON.parse(readFileSync(resolve("../../package.json"),"utf8")).version;
      writeFileSync(resolve(dir,"release.json"),JSON.stringify({version,channel:"candidate"})+"\n");
      const paths=readdirSync(dir,{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>resolve(e.parentPath,e.name).slice(dir.length+1).replaceAll("\\","/")).filter(p=>p!=="sw.js"&&p!=="_headers").sort();
      const sha=createHash("sha256").update(readFileSync(resolve(dir,"_headers")));for(const p of paths)sha.update(p).update(readFileSync(resolve(dir,p)));
      const cache="protein-shell-"+sha.digest("hex").slice(0,16);
      const shell=paths.filter(p=>!p.startsWith("ocr/"));
      const output=`const CACHE=${JSON.stringify(cache)}, ASSETS=${JSON.stringify(shell)}, OCR=${JSON.stringify(paths.filter(p=>p.startsWith("ocr/")))};
const base=new URL("./",self.location.href);
const index=new URL("index.html",base);
const allowed=new Set(ASSETS.map(p=>new URL(p,base).href));
const optional=new Set(OCR.map(p=>new URL(p,base).href));
// Cache the canonical root directly. A redirected response cannot reliably serve a navigation.
self.addEventListener("install",e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  const requests=[...allowed].map(url=>new Request(url===index.href?base.href:url,{cache:"reload",redirect:"error"}));
  await cache.addAll(requests);
})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  await self.clients.claim();
  for(const name of await caches.keys())if(name.startsWith("protein-shell-")&&name!==CACHE)await caches.delete(name);
})()));
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET")return;
  const url=new URL(e.request.url);
  if(url.origin!==base.origin)return;
  // Account and callback routes belong to the hosting provider.
  if(e.request.mode==="navigate"){
    if(url.pathname===base.pathname||url.pathname===index.pathname)
      e.respondWith(caches.open(CACHE).then(c=>c.match(base.href,{ignoreVary:true})).then(r=>r||fetch(e.request)));
    return;
  }
  if(optional.has(url.href)){
    e.respondWith((async()=>{
      const c=await caches.open(CACHE);
      const hit=await c.match(url.href,{ignoreVary:true});
      if(hit)return hit;
      const response=await fetch(e.request);
      if(response.status===200&&!response.redirected)await c.put(url.href,response.clone());
      return response;
    })());
    return;
  }
  if(allowed.has(url.href)){
    const key=url.href===index.href?base.href:url.href;
    e.respondWith(caches.open(CACHE).then(c=>c.match(key,{ignoreVary:true})).then(r=>r||fetch(e.request)));
  }
});`;
      writeFileSync(resolve(dir,"sw.js"),output);
    }
  }]
});
