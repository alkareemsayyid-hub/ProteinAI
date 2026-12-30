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
