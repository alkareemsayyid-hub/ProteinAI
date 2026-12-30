// Isolated same-origin browser upgrade smoke. Requires the previous and candidate static directories.
import {chromium} from "playwright";
import {createServer} from "node:http";
import {readFileSync,statSync} from "node:fs";
import {resolve,sep,extname} from "node:path";
import assert from "node:assert/strict";
const [baseline,candidate]=process.argv.slice(2).map(p=>resolve(p));
assert(baseline&&candidate&&baseline!==candidate,"Pass distinct old and candidate site directories.");
const oldWorker=readFileSync(resolve(baseline,"sw.js"),"utf8");
const newWorker=readFileSync(resolve(candidate,"sw.js"),"utf8");
assert.notEqual(oldWorker,newWorker,"Builds must differ.");
let serving=baseline;
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".json":"application/json",".webmanifest":"application/manifest+json",".png":"image/png",".svg":"image/svg+xml",".woff":"font/woff",".woff2":"font/woff2"};
const server=createServer((req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
    const file=resolve(serving,"."+pathname+(pathname.endsWith("/")?"index.html":""));
    assert(file.startsWith(serving+sep)&&statSync(file).isFile());
    res.writeHead(200,{"Content-Type":mime[extname(file)]??"application/octet-stream","Cache-Control":"no-store",
      "Content-Security-Policy":"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"});
    res.end(readFileSync(file));
  }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const url="http://127.0.0.1:"+server.address().port+"/";
let browser;
try{
  browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]}:{});
  const context=await browser.newContext({viewport:{width:390,height:844}});
  let page=await context.newPage();
  await page.goto(url);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await page.getByRole("button",{name:/Air putih/}).click();
  await page.getByRole("button",{name:"500 ml",exact:true}).click();
  await page.getByRole("button",{name:"Simpan minuman"}).click();
  await page.getByRole("heading",{name:"Detail hari"}).waitFor();
  await page.reload();
  await page.getByRole("button",{name:/Air putih.*500/}).waitFor();
  serving=candidate;
  // Let the new worker install while the old page still owns its controller.
  await page.evaluate(async()=>{
    const reg=await navigator.serviceWorker.ready;
    await reg.update();
    await new Promise((resolve,reject)=>{
      const start=Date.now();
      const timer=setInterval(()=>{
        if(reg.waiting){clearInterval(timer);resolve(true);}
        else if(Date.now()-start>30000){clearInterval(timer);reject(Error("No waiting worker"));}
      },100);
    });
  });
  await page.close();
  page=await context.newPage();
  await page.goto(url);
  const version=JSON.parse(readFileSync(resolve(candidate,"release.json"),"utf8")).version;
  // A new tab may open during activation. Reload until it sees the candidate shell.
  const deadline=Date.now()+30000;
  while(true){
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    if(await page.evaluate(async v=>{
      try{return (await (await fetch("./release.json",{cache:"no-store"})).json()).version===v&&
        (await caches.keys()).filter(k=>k.startsWith("protein-shell-")).length===1;}catch{return false;}
    },version)){
      await page.reload();
      break;
    }
    assert(Date.now()<deadline,"Candidate worker did not activate");
    await new Promise(r=>setTimeout(r,300));
    await page.reload();
  }
  await page.getByRole("button",{name:/Air putih.*500/}).waitFor();
  await page.getByRole("button",{name:"Buka profil"}).click();
  await page.getByRole("button",{name:/Data dan privasi/}).click();
  await page.getByText("Versi aplikasi "+version,{exact:true}).waitFor();
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button",{name:/Air putih.*500/}).waitFor();
  console.log("Same-origin upgrade passed, journal preserved and offline restart works.");
}finally{
  await browser?.close();
  server.close();
}
