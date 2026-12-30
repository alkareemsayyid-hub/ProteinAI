// Smoke installability against an authorized running build. Default localhost only.
// The browser context is fresh and never uses the user's actual browser session.
import {chromium} from "playwright";
import assert from "node:assert/strict";
const url=new URL(process.argv[2]??"http://localhost:4173/");
assert(["localhost","127.0.0.1"].includes(url.hostname),"Use a disposable local build for this synthetic test.");
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]}:{});
try{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const page=await context.newPage();
 await page.goto(url.href);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const manifest=await page.evaluate(async()=>{
   const link=document.querySelector('link[rel="manifest"]');
   return await(await fetch(link.href)).json();
 });
 assert.equal(manifest.display,"standalone");
 assert.equal(manifest.scope,"./");
 for(const size of ["192x192","512x512"])assert(manifest.icons.some(i=>i.sizes===size));
 const cdp=await context.newCDPSession(page);
 const errors=await cdp.send("Page.getInstallabilityErrors");
 assert.deepEqual(errors.installabilityErrors,[],"Chromium installability diagnostics");
 await context.setOffline(true);
 await page.reload();
 await page.getByRole("heading",{name:"Hari ini",exact:true}).waitFor();
 await page.getByRole("button",{name:/Air putih/}).click();
 await page.getByRole("button",{name:"250 ml",exact:true}).click();
 await page.getByRole("button",{name:"Simpan minuman"}).click();
 await page.getByRole("heading",{name:"Detail hari"}).waitFor();
 await page.reload();
 await page.getByRole("button",{name:/Air putih.*250/}).waitFor();
 console.log("Chromium installability diagnostics passed; offline restart and synthetic save passed. Physical installation remains to be checked.");
}finally{await browser.close();}
