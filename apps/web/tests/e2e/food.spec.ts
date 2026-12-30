import {test,expect} from "@playwright/test";
test("catalog source, actual portion, and unknown sugar",async({page})=>{
 await page.goto("/");await page.getByRole("button",{name:"Tambah",exact:true}).click();await page.getByRole("button",{name:"Catat konsumsi"}).click();
 await page.getByLabel("Nama makanan").fill("Nasi uji");await page.getByText("Cari bahan di database gizi").click();await page.getByLabel("Cari bahan",{exact:true}).fill("nasi putih");await page.getByRole("button",{name:/Nasi putih matang tanpa garam/}).click();
 await expect(page.getByLabel("Dimakan (g)")).toHaveValue("");await page.getByLabel("Dimakan (g)").fill("150");await page.getByRole("button",{name:"Catat",exact:true}).click();
 await expect(page.getByText("≈ 195 kcal",{exact:true}).first()).toBeVisible();await expect(page.getByText(/USDA FDC SR Legacy/).first()).toBeVisible();
 await expect(page.getByText("Belum diketahui",{exact:true}).first()).toBeVisible();
});
test("actual Indonesian OCR works offline; no upload; check-only and conversion",async({page,context})=>{
 test.setTimeout(150000);
 const external:string[]=[];context.on("request",r=>{if(!r.url().startsWith("http://localhost:4173/")&&!r.url().startsWith("blob:")&&!r.url().startsWith("data:"))external.push(r.url());});
 await page.goto("/");await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await page.getByRole("button",{name:"Tambah",exact:true}).click();await page.getByRole("button",{name:/Foto makanan \/ label/}).click();
 await page.getByRole("button",{name:/Siapkan OCR offline/}).click();await expect(page.getByText("Aset OCR tersedia di cache offline.")).toBeVisible({timeout:30000});
 await context.setOffline(true);
 const image=await page.evaluate(()=>{
  const c=document.createElement("canvas");c.width=1100;c.height=800;const g=c.getContext("2d")!;g.fillStyle="white";g.fillRect(0,0,c.width,c.height);g.fillStyle="black";g.font="40px Arial";
  ["INFORMASI NILAI GIZI","Takaran saji 30 g","3 sajian per kemasan","Jumlah per sajian","Energi total 150 kkal","Lemak total 5 g","Protein 4 g","Karbohidrat total 22 g","Gula 6 g","Natrium 140 mg"].forEach((l,i)=>g.fillText(l,30,55+i*72));
  return c.toDataURL("image/png").split(",")[1];
 });
 await page.getByLabel("Tujuan").selectOption("check");await page.locator('input[type=file][multiple]').setInputFiles({name:"synthetic-label.png",mimeType:"image/png",buffer:Buffer.from(image,"base64")});
 await page.getByRole("button",{name:"Baca label"}).click();await expect(page.getByRole("heading",{name:"Periksa hasil OCR"})).toBeVisible({timeout:125000});
 await expect(page.getByText("150 kcal",{exact:true})).toBeVisible();await expect(page.getByLabel("Basis label")).toHaveValue("serving");
 await expect(page.getByRole("button",{name:"Lanjut review nutrisi"})).toBeDisabled();await page.getByRole("checkbox").check();await page.getByRole("button",{name:"Lanjut review nutrisi"}).click();
 await page.getByLabel("Nama makanan").fill("Label sintetis");await page.getByLabel("Dimakan (serving)").fill("1.5");await expect(page.getByLabel("Energi komponen 1")).toHaveValue("150");await expect(page.getByLabel("Gula tambahan komponen 1")).toHaveValue("");
 await page.getByRole("button",{name:"Hitung gizi",exact:true}).click();await expect(page.getByRole("heading",{name:"Hasil cek gizi"})).toBeVisible();await expect(page.getByText("225 kcal",{exact:true}).first()).toBeVisible();await expect(page.getByRole("heading",{name:"Foto sementara"})).toBeVisible();
 await page.reload();await expect(page.getByText("Belum ada konsumsi tercatat")).toBeVisible();await page.getByRole("button",{name:"Riwayat",exact:true}).click();await page.getByRole("button",{name:/Label sintetis/}).click();await page.getByRole("button",{name:"Catat yang dimakan"}).click();await page.getByLabel("Dimakan (serving)").fill("1");await page.getByRole("button",{name:"Catat",exact:true}).click();await expect(page.getByText("150 kcal",{exact:true}).first()).toBeVisible();await expect(page.getByRole("heading",{name:"Foto sementara"})).toBeVisible();expect(external).toEqual([]);
});
