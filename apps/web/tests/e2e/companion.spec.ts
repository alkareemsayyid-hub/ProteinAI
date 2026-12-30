import {test,expect} from "@playwright/test";
import {spawnSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {resolve,join} from "node:path";
test("offline encrypted browser → Python → browser proposal; zero journal writes",async({page,context})=>{
 test.setTimeout(90000);
 const external:string[]=[];context.on("request",r=>{if(!r.url().startsWith("http://localhost:4173/")&&!r.url().startsWith("blob:")&&!r.url().startsWith("data:"))external.push(r.url());});
 await page.goto("/");await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await page.getByRole("button",{name:"Tambah",exact:true}).click();await page.getByRole("button",{name:"Cek gizi",exact:false}).click();
 await page.getByLabel("Nama makanan").fill("Cek AI sintetis");await page.getByLabel("Energi komponen 1").fill("160");await page.getByRole("button",{name:"Hitung gizi",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Hasil cek gizi"})).toBeVisible();
 await page.getByRole("button",{name:"Analisis teks via laptop"}).click();await expect(page.getByRole("heading",{name:"AI Companion"})).toBeVisible();await context.setOffline(true);
 await page.setViewportSize({width:360,height:800});await page.getByLabel("Teks yang akan dianalisis").fill("Berapa gizi nasi putih?");expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await expect(page.getByRole("heading",{name:"Referensi yang disebut dalam teks"})).toBeVisible();await expect(page.getByText("1 referensi dipilih")).toHaveCount(0);await page.getByRole("button",{name:/Nasi putih matang tanpa garam.*kata: nasi putih/}).click();await expect(page.getByText("1 referensi dipilih",{exact:false})).toBeVisible();
 await page.getByLabel("Frasa sandi paket (minimal 12 karakter)").fill("synthetic-browser-passphrase");await page.getByLabel("Ulangi frasa sandi paket").fill("synthetic-browser-passphrase");
 const dir=mkdtempSync(join(tmpdir(),"protein-companion-e2e-"));
 try{
  const dp=page.waitForEvent("download");await page.getByRole("button",{name:"Ekspor pekerjaan terenkripsi"}).click();const d=await dp;const input=join(dir,"packet.proteinjob"),output=join(dir,"packet.proteinresult");await d.saveAs(input);
  expect(readFileSync(input,"utf8")).not.toContain("Berapa gizi nasi putih");
  const proc=spawnSync("python",["tests/browser_bridge.py",input,output],{cwd:resolve("companion"),env:{...process.env,PYTHONPATH:"."},encoding:"utf8",timeout:30000});expect(proc.status,proc.stderr).toBe(0);
  await page.getByLabel("File hasil AI").setInputFiles(output);await page.getByLabel("Frasa sandi hasil").fill("synthetic-browser-passphrase");await page.getByRole("button",{name:"Impor dan periksa"}).click();
  await expect(page.getByText("Hasil tervalidasi. Jurnal tidak berubah.")).toBeVisible();await expect(page.getByText("Usulan tersedia")).toBeVisible();await expect(page.getByText("Nasi putih matang tanpa garam",{exact:true}).last()).toBeVisible();await expect(page.getByText("Usulan niat: konsultasi (belum diterapkan)",{exact:false})).toBeVisible();await expect(page.getByText("Hal yang perlu diklarifikasi")).toHaveCount(0);
  await page.getByRole("button",{name:"Buka catatan terkait"}).click();await expect(page.getByRole("heading",{name:"Hasil cek gizi"})).toBeVisible();await page.reload();await expect(page.getByText("Belum ada konsumsi tercatat")).toBeVisible();expect(external).toEqual([]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test("offline visual packet → Python proposal → explicit household portion → check-only correction",async({page,context})=>{
 test.setTimeout(90000);
 const external:string[]=[];context.on("request",r=>{if(!r.url().startsWith("http://localhost:4173/")&&!r.url().startsWith("blob:")&&!r.url().startsWith("data:"))external.push(r.url());});
 await page.setViewportSize({width:360,height:800});await page.goto("/");await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await context.setOffline(true);
 await page.getByRole("button",{name:"Tambah",exact:true}).click();await page.getByRole("button",{name:/Foto makanan \/ label/}).click();
 await page.getByLabel("Tujuan").selectOption("check");await page.getByLabel("Jenis foto yang ditambahkan").selectOption("food");
 const image=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=320;c.height=240;const g=c.getContext("2d")!;g.fillStyle="#eeeeee";g.fillRect(0,0,320,240);g.fillStyle="#fff";g.beginPath();g.ellipse(160,120,110,70,0,0,Math.PI*2);g.fill();return c.toDataURL("image/jpeg").split(",")[1];});
 await page.locator('input[type=file][multiple]').setInputFiles([1,2].map(i=>({name:"synthetic-food-"+i+".jpg",mimeType:"image/jpeg",buffer:Buffer.from(image,"base64")})));
 await expect(page.getByRole("button",{name:"Hapus foto"})).toHaveCount(2);
 await page.getByRole("button",{name:"Lanjut input manual / katalog"}).click();
 await page.getByLabel("Nama makanan").fill("Foto sintetis");await page.getByRole("button",{name:"Hitung gizi",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Hasil cek gizi"})).toBeVisible();await page.getByRole("button",{name:"Analisis foto via laptop"}).click();
 await page.getByRole("checkbox",{name:/Foto 1/}).check();await page.getByRole("checkbox",{name:/Foto 2/}).check();
 await page.getByLabel("Cari kandidat bahan (opsional)").fill("nasi putih");await page.getByRole("checkbox",{name:"Nasi putih matang tanpa garam",exact:true}).check();
 await page.getByLabel("Frasa sandi paket (minimal 12 karakter)").fill("synthetic-browser-passphrase");await page.getByLabel("Ulangi frasa sandi paket").fill("synthetic-browser-passphrase");
 const dir=mkdtempSync(join(tmpdir(),"protein-visual-e2e-"));
 try{
  const dp=page.waitForEvent("download");await page.getByRole("button",{name:"Ekspor pekerjaan terenkripsi"}).click();const d=await dp;const input=join(dir,"packet.proteinjob"),output=join(dir,"packet.proteinresult");await d.saveAs(input);
  expect(readFileSync(input,"utf8")).not.toContain("contentB64");
  const proc=spawnSync("python",["tests/browser_bridge.py",input,output],{cwd:resolve("companion"),env:{...process.env,PYTHONPATH:"."},encoding:"utf8",timeout:30000});expect(proc.status,proc.stderr).toBe(0);
  await page.getByLabel("File hasil AI").setInputFiles(output);await page.getByLabel("Frasa sandi hasil").fill("synthetic-browser-passphrase");await page.getByRole("button",{name:"Impor dan periksa"}).click();
  await expect(page.getByText("Hasil tervalidasi. Jurnal tidak berubah.")).toBeVisible();await expect(page.getByText("Foto tidak menentukan apakah makanan dikonsumsi.")).toBeVisible();
  await page.getByRole("checkbox",{name:"Nasi putih matang tanpa garam",exact:true}).last().check();await page.getByRole("button",{name:"Buka draft koreksi komponen"}).click();
  await expect(page.getByLabel("Dimakan (g)")).toHaveValue("");await page.getByText("Perkirakan berat dari ukuran rumah tangga").click();await page.getByLabel("Ukuran acuan").selectOption("85462");await page.getByLabel("Jumlah ukuran untuk porsi").fill("0,5");
  await page.getByRole("button",{name:"Gunakan estimasi berat"}).click();await expect(page.getByLabel("Dimakan (g)")).toHaveValue("79");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.getByRole("button",{name:"Hitung gizi",exact:true}).click();await expect(page.getByRole("heading",{name:"Hasil cek gizi"})).toBeVisible();await expect(page.getByText("≈ 103 kcal",{exact:true}).first()).toBeVisible();await expect(page.getByText(/food_portion 85462/).first()).toBeVisible();
  await page.reload();await expect(page.getByText("Belum ada konsumsi tercatat")).toBeVisible();expect(external).toEqual([]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
