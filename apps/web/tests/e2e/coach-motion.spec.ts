import {test,expect} from "@playwright/test";

test("reduced motion skips the splash, latest reply clears the composer",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.setViewportSize({width:390,height:844});
  await page.goto("/");
  await expect(page.locator("#opening")).toHaveCount(0);
  const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
  await click("Riwayat");
  await expect(page.locator("main")).toHaveCSS("animation-name","none");
  await click("Coach Sein");
  await expect(page.getByRole("navigation")).toHaveAttribute("data-tab","coach");
  await expect(page.getByRole("button",{name:"Dengarkan sapaan Coach Sein"})).toBeVisible();
  for (const name of ["Protein","Air","Kenapa?","Kalori","Air","Kenapa?"])await click(name);
  await expect(page.getByRole("article")).toHaveCount(6);
  await expect.poll(async()=>{
    const item=await page.locator("article").last().boundingBox();
    const composer=await page.locator(".chat-composer").boundingBox();
    return !!item && !!composer && item.y+item.height<=composer.y;
  }).toBeTruthy();
  await expect(page.getByRole("button",{name:"Dengarkan jawaban 6"})).toBeVisible();
  await click("Bersihkan chat");
  await expect(page.getByRole("article")).toHaveCount(0);
  await click("Hari Ini");
  await expect(page.locator("main")).toHaveAttribute("data-motion","previous");
  await click("Tambah");
  await expect(page.locator("main")).toHaveAttribute("data-motion","up");
});
