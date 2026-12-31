// Run against a production preview in Playwright's fresh isolated context.
import {test,expect} from "@playwright/test";
test("NFR-03 warm offline journal with 1000 synthetic meals",async({page,context})=>{
  test.setTimeout(300000);
  page.setDefaultTimeout(12000);
  const external:string[]=[];
  page.on("request",r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(page.url()).origin&&page.url()!=="about:blank")external.push(r.url());});
  await page.goto("/");
  await page.evaluate(async()=>{await navigator.serviceWorker.ready});
  await context.setOffline(true);
  const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
  await click("Tambah");await page.getByRole("button",{name:/^Catat konsumsi/}).click();
  await page.getByLabel("Nama makanan").fill("QA");
  await page.getByLabel("Energi komponen 1").fill("100");
  await click("Catat");
  await expect(page.getByRole("heading",{name:"Detail konsumsi"})).toBeVisible();
  await page.evaluate(async()=>{
    const db=await new Promise<IDBDatabase>(resolve=>{
      const req=indexedDB.open("protein-ai-journal");req.onsuccess=()=>resolve(req.result);
    });
    for(const name of ["meals","items","nutrientValues"]){
      const tx=db.transaction(name,"readwrite"),store=tx.objectStore(name),request=store.getAll();
      request.onsuccess=()=>{
        for(let i=1;i<1000;i++)for(const row of request.result){
          const copy={...row,id:i+"-"+row.id};
          if(row.mealId)copy.mealId=i+"-"+row.mealId;
          if(row.itemId)copy.itemId=i+"-"+row.itemId;
          if(name==="meals")copy.date=new Date(Date.parse(row.date)-Math.ceil(i/4)*86400000).toISOString().slice(0,10);
          store.add(copy);
        }
      };
      await new Promise<void>((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);});
    }
    db.close();
  });
  const load:number[]=[],save:number[]=[];
  for(let i=1;i<=30;i++){
    console.log("Run",i);
    let start=performance.now();
    await page.reload();
    const water=page.getByRole("button",{name:/Air putih/});
    await water.waitFor();
    await water.click({trial:true});
    load.push(performance.now()-start);
    await water.click();await click("250 ml");
    start=performance.now();
    await click("Simpan minuman");
    await page.waitForFunction(n=>document.querySelector(".water-icon")?.closest("button")?.querySelector("strong")?.textContent?.replace(/\D/g,"")===String(n),i*250);
    save.push(performance.now()-start);
  }
  const p95=(x:number[])=>Math.round([...x].sort((a,b)=>a-b)[28]);
  console.log(JSON.stringify({openP95:p95(load),saveP95:p95(save),load,save}));
  expect(p95(load)).toBeLessThanOrEqual(3000);
  expect(p95(save)).toBeLessThanOrEqual(1000);
  expect(external).toEqual([]);
});
