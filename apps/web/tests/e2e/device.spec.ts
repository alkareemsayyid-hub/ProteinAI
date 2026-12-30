import { test, expect, type Page, type Locator } from "@playwright/test";

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
}

async function reachable(control: Locator) {
  await control.scrollIntoViewIfNeeded();
  await expect(control).toBeVisible();
  expect(await control.evaluate(el => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return !!hit && (hit === el || el.contains(hit));
  })).toBeTruthy();
}

// Browser emulation only; neither a real Android keyboard nor an installed OS PWA.
test.describe("Phase 07.2 touch device emulation", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  test("touch navigation, rotation and shortened viewport allow journal actions after scrolling", async ({ page, context, baseURL }) => {
    const errors: string[] = [], external: string[] = [];
    page.on("pageerror", e => errors.push(e.message));
    context.on("request", r => {
      const u = new URL(r.url());
      if (/^https?:$/.test(u.protocol) && u.origin !== new URL(baseURL!).origin) external.push(u.origin);
    });
    await page.goto("/");
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const nav = page.getByRole("navigation", { name: "Navigasi utama" });
    const add = nav.getByRole("button", { name: "Tambah", exact: true });
    const profile = nav.getByRole("button", { name: "Buka profil" });
    for (const viewport of [{width:390,height:844}, {width:844,height:390}, {width:320,height:568}]) {
      await page.setViewportSize(viewport);
      await fits(page);
      const bounds = await nav.boundingBox(), plus = await add.boundingBox();
      expect(Math.abs(plus!.x + plus!.width / 2 - bounds!.x - bounds!.width / 2)).toBeLessThan(1);
      expect(plus!.y).toBeLessThan(bounds!.y);
      for (const button of await nav.getByRole("button").all()) {
        const box = await button.boundingBox();
        expect(box!.width).toBeGreaterThanOrEqual(44);
        expect(box!.height).toBeGreaterThanOrEqual(44);
        await reachable(button);
      }
    }
    await profile.tap();
    await expect(profile).toHaveAttribute("aria-current","page");
    await page.getByLabel("Tema").selectOption("dark");
    await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
    await nav.getByRole("button",{name:"Coach Sein",exact:true}).tap();
    const composer=page.getByRole("textbox",{name:"Tanya Coach Sein"});
    await composer.tap();
    // Approximate space remaining with a software keyboard. Physical IME behavior is a separate gate.
    await page.setViewportSize({width:320,height:330});
    await composer.fill("Berapa air hari ini?");
    const send=page.getByRole("button",{name:"Tanya",exact:true});
    const before=await send.evaluate(el=>{
      const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      return {box:{x:r.x,y:r.y,w:r.width,h:r.height},hit:hit?.closest("button")?.getAttribute("aria-label")??hit?.tagName??null,viewport:innerHeight,scrollY,scrollHeight:document.documentElement.scrollHeight};
    });
    console.log("Short viewport send:",JSON.stringify(before));
    // Scroll the composer away from the fixed navigation if necessary.
    await send.evaluate(el=>el.scrollIntoView({block:"center"}));
    await reachable(send);
    await send.tap();
    await expect(page.locator("article").last()).toContainText("Berapa air hari ini?");
    await fits(page);
    await page.setViewportSize({width:844,height:390});
    await nav.getByRole("button",{name:"Hari Ini",exact:true}).tap();
    await context.setOffline(true);
    await page.reload();
    await page.getByRole("button",{name:/Air putih/}).tap();
    await page.getByRole("button",{name:"250 ml",exact:true}).tap();
    const save=page.getByRole("button",{name:"Simpan minuman",exact:true});
    await reachable(save);
    await save.tap();
    await expect(page.getByRole("heading",{name:"Detail hari"})).toBeVisible();
    // Reload in the same isolated context (not a device process restart).
    await page.reload();
    await expect(page.getByRole("button",{name:/Air putih.*250/})).toBeVisible();
    await fits(page);
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
  });
});

test("Phase 07.2 desktop keyboard navigation and resized Coach composer", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading",{name:"Hari ini",exact:true})).toBeVisible();
  const nav=page.getByRole("navigation",{name:"Navigasi utama"});
  const home=nav.getByRole("button",{name:"Hari Ini",exact:true});
  await home.focus();
  for (const name of ["Riwayat","Tambah","Coach Sein","Buka profil"]) {
    await page.keyboard.press("Tab");
    await expect(nav.getByRole("button",{name,exact:true})).toBeFocused();
  }
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading",{name:"Profil",exact:true})).toBeVisible();
  await page.setViewportSize({width:768,height:390});
  const coach=nav.getByRole("button",{name:"Coach Sein",exact:true});
  await coach.focus();
  await page.keyboard.press("Enter");
  const input=page.getByRole("textbox",{name:"Tanya Coach Sein"});
  await input.focus();
  await page.keyboard.type("Protein hari ini");
  await page.keyboard.press("Enter");
  await expect(page.locator("article").last()).toContainText("Protein hari ini");
  await fits(page);
});
