import { test, expect, type Page } from "@playwright/test";
async function today(page:Page){await page.goto("/");await expect(page.getByRole("heading",{name:"Hari ini",exact:true})).toBeVisible();}
async function addManual(page:Page,name:string,check=false){
  await page.getByRole("button",{name:"Tambah",exact:true}).click();
  await page.getByRole("button",{name:check?"Cek gizi":"Catat konsumsi"}).click();
  await page.getByLabel("Nama makanan").fill(name);
  await page.getByLabel("Asal nilai").selectOption("label");
  await page.getByLabel("Sumber / asumsi").fill("Label sintetis untuk uji");
  await page.getByLabel("Dimakan (serving)").fill("1.5");
  await page.getByLabel("Energi komponen 1").fill("160");
  await page.getByLabel("Protein komponen 1").fill("8");
  await page.getByLabel("Karbohidrat komponen 1").fill("20");
  await page.getByLabel("Lemak komponen 1").fill("5");
  await page.getByRole("button",{name:check?"Hitung gizi":"Catat",exact:true}).click();
}
test("manual meal persistence, correction and deletion",async({page})=>{
  await today(page);await addManual(page,"Menu uji");await expect(page.getByRole("heading",{name:"Detail konsumsi"})).toBeVisible();
  await expect(page.getByText("240 kcal",{exact:true}).first()).toBeVisible();
  await page.reload();await expect(page.getByRole("button",{name:/Menu uji/})).toBeVisible();
  await page.getByRole("button",{name:/Menu uji/}).click();await page.getByRole("button",{name:"Koreksi",exact:true}).click();
  await page.getByLabel("Dimakan (serving)").fill("0.5");await page.getByRole("button",{name:"Simpan koreksi"}).click();
  await expect(page.getByText("80 kcal",{exact:true}).first()).toBeVisible();
  page.once("dialog",d=>d.accept());await page.getByRole("button",{name:"Hapus",exact:true}).click();
  await expect(page.getByText("Belum ada konsumsi tercatat")).toBeVisible();
});
test("check is not an entry; convert once with actual portion; unknown added sugar",async({page})=>{
  await today(page);await addManual(page,"Cek uji",true);await expect(page.getByRole("heading",{name:"Hasil cek gizi"})).toBeVisible();
  await page.reload();await expect(page.getByText("Belum ada konsumsi tercatat")).toBeVisible();
  await page.getByRole("button",{name:"Riwayat",exact:true}).click();await page.getByRole("button",{name:/Cek uji/}).click();await page.getByRole("button",{name:"Catat yang dimakan"}).click();
  await page.getByLabel("Dimakan (serving)").fill("0.5");await page.getByRole("button",{name:"Catat",exact:true}).click();await expect(page.getByRole("heading",{name:"Detail konsumsi"})).toBeVisible();
  await expect(page.getByText("80 kcal",{exact:true}).first()).toBeVisible();await expect(page.getByText("Belum diketahui",{exact:true}).first()).toBeVisible();
  await page.reload();await expect(page.getByRole("button",{name:/Cek uji/})).toHaveCount(1);
});
test("target, water, dark mode, offline shell and persisted journal",async({page,context})=>{
  await today(page);await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await page.getByRole("button",{name:"Buka profil"}).click();await page.getByRole("button",{name:"Atur",exact:true}).click();
  await page.getByLabel("Energi (kkal)").fill("2500");await page.getByLabel("Protein (g)").fill("130");await page.getByLabel("Batas gula tambahan (g)").fill("0");await page.getByLabel("Target minum (ml)").fill("2000");await page.getByRole("button",{name:"Terapkan target"}).click();await expect(page.getByRole("heading",{name:"Profil dan target"})).toBeVisible();
  await page.getByLabel("Tema").selectOption("dark");await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
  await page.reload();await page.getByRole("button",{name:/Air putih/}).click();await page.getByRole("button",{name:"500 ml",exact:true}).click();await page.getByRole("button",{name:"Simpan minuman"}).click();
  await expect(page.getByText("500 ml",{exact:true}).last()).toBeVisible();await page.reload();
  await expect(page.getByRole("button",{name:/Air putih.*500/})).toBeVisible();await context.setOffline(true);await page.reload();await expect(page.getByRole("heading",{name:"Hari ini",exact:true})).toBeVisible();
  await addManual(page,"Offline uji");await expect(page.getByRole("heading",{name:"Detail konsumsi"})).toBeVisible();await page.reload();await expect(page.getByRole("button",{name:/Offline uji/})).toBeVisible();
});
test("responsive dashboard and no external network",async({page})=>{
  const external:string[]=[];page.on("request",r=>{if(!r.url().startsWith("http://localhost:4173/")&&!r.url().startsWith("data:"))external.push(r.url());});
  for(const w of [360,390,768,1366]){await page.setViewportSize({width:w,height:844});await today(page);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();}
  expect(external).toEqual([]);
});
test("encrypted backup downloads and restore preview requires confirmation",async({page})=>{
  await today(page);await addManual(page,"Cadangan uji");await expect(page.getByRole("heading",{name:"Detail konsumsi"})).toBeVisible();await page.reload();await expect(page.getByRole("button",{name:/Cadangan uji/})).toBeVisible();
  await page.getByRole("button",{name:"Buka profil"}).click();await page.getByRole("button",{name:/Data dan privasi/}).click();await page.getByRole("button",{name:/Cadangan terenkripsi/}).click();
  await page.getByLabel("Kata sandi (minimal 12 karakter)").fill("synthetic-test-password");
  await page.getByLabel("Ulangi kata sandi").fill("synthetic-test-password");
  const downloadPromise=page.waitForEvent("download");await page.getByRole("button",{name:"Ekspor terenkripsi"}).click();const download=await downloadPromise;const path=await download.path();
  expect(path).toBeTruthy();
  await page.getByLabel("File cadangan").setInputFiles(path!);await page.getByLabel("Kata sandi cadangan",{exact:true}).fill("wrong-password");await page.getByRole("button",{name:"Periksa cadangan"}).click();await expect(page.getByRole("alert")).toContainText("Kata sandi salah");
  await page.getByLabel("Kata sandi cadangan",{exact:true}).fill("synthetic-test-password");await page.getByRole("button",{name:"Periksa cadangan"}).click();
  await expect(page.getByText("1 konsumsi · 0 minuman mandiri · 0 target")).toBeVisible();await expect(page.getByRole("button",{name:"Pulihkan dan ganti jurnal"})).toBeDisabled();
  await page.getByRole("checkbox").check();await page.getByRole("button",{name:"Pulihkan dan ganti jurnal"}).click();await expect(page.getByRole("button",{name:/Cadangan uji/})).toBeVisible();
});

test("Coach reads today's journal offline and forgets the conversation",async({page,context})=>{
  await today(page);
  await addManual(page,"Menu Coach");
  await expect(page.getByRole("heading",{name:"Detail konsumsi"})).toBeVisible();
  await page.reload();
  await expect(page.getByText("Menu Coach").first()).toBeVisible();
  await context.setOffline(true);
  const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
  await click("Coach Sein");
  const answer=page.locator("article").first();
  await click("Protein");
  await expect(answer).toContainText("tercatat 12 g");
  await click("Kenapa?");
  await expect(answer).toContainText("1 catatan konsumsi");
  await click("Gula tambahan");
  await expect(answer).toContainText("belum diketahui");
  await click("Air");
  await expect(answer).toContainText("belum dicatat");
  await page.getByLabel("Tanya Coach Sein").fill("hapus semua jurnal");
  await click("Tanya");
  await expect(answer).toContainText("Belum ada yang berubah");
  await click("Bersihkan chat");
  await click("Kenapa?");
  await expect(answer).toContainText("satu per satu");
  await click("Hari Ini");
  await expect(page.getByText("Menu Coach").first()).toBeVisible();
  await click("Coach Sein");
  await expect(page.locator("article")).toHaveCount(0);
});

test("Coach memory requires consent, only suggests new volumes and forgets offline",async({page,context})=>{
  await today(page);
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await context.setOffline(true);
  const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
  const ask=async(q:string)=>{await page.getByLabel("Tanya Coach Sein").fill(q);await click("Tanya");};
  const memory=()=>page.getByText("Memori Coach Sein",{exact:true}).click();
  const water=()=>page.getByRole("button",{name:/Air putih/}).click();
  await water();await click("500 ml");await click("Simpan minuman");await expect(page.getByRole("heading",{name:"Detail hari"})).toBeVisible();await page.reload();
  await click("Coach Sein");
  await ask("Hari ini nasi setengah");
  await expect(page.locator("article").first()).toContainText("Koreksi");
  await ask("Mulai sekarang tumbler gw 800 ml");
  await click("Batal");
  await expect(page.getByText(/Tumbler · belum diatur/)).toBeVisible();
  await ask("Mulai sekarang tumbler gw 800 ml");
  await click("Ingat tumbler 800 ml");
  await expect(page.getByText(/Tumbler · 800 ml/)).toBeVisible();
  await memory();
  await page.getByLabel("Nama panggilan").fill("Uji");
  await click("Simpan nama");
  await expect(page.getByText(/Hai, Uji/)).toBeVisible();
  await page.getByLabel("Selalu jelaskan").click();
  await expect(page.getByText(/Dengan penjelasan/)).toBeVisible();
  await page.reload();
  await water();
  await expect(page.getByLabel(/Volume yang benar/)).toHaveValue("");
  await click("Tumbler penuh · 800 ml");
  await click("Simpan minuman");await expect(page.getByRole("heading",{name:"Detail hari"})).toBeVisible();await page.reload();
  await click("Coach Sein");
  await click("Air");
  await expect(page.locator("article").first()).toContainText("2 catatan");
  await memory();
  await page.getByLabel("Kapasitas tumbler").fill("600");
  await click("Simpan kapasitas");
  await expect(page.getByText(/Tumbler · 600 ml/)).toBeVisible();
  await memory();await click("Lupakan tumbler");
  await expect(page.getByText(/Tumbler · belum diatur/)).toBeVisible();
  await page.reload();await click("Coach Sein");
  await ask("Tumbler gw berapa?");
  await expect(page.locator("article").first()).toContainText("Berapa kapasitas");
  await click("Air");
  await expect(page.locator("article").first()).toContainText("1.300 ml");
  await click("Hari Ini");await water();
  await expect(page.getByText(/Tumbler penuh/)).toHaveCount(0);
});
