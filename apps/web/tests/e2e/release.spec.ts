import {test,expect} from "@playwright/test";
for(const width of [360,390,768,1366]){
  test("production shell, keyboard and offline restart at "+width,async({page,context,baseURL})=>{
    const errors:string[]=[],external:string[]=[];
    page.on("pageerror",err=>errors.push(err.message));
    context.on("request",req=>{
      const u=new URL(req.url());
      if(/^https?:$/.test(u.protocol)&&u.origin!==new URL(baseURL!).origin)external.push(u.origin);
    });
    await page.setViewportSize({width,height:width<500?800:width===768?390:768});
    const response=await page.goto("/");
    expect(response?.headers()["content-security-policy"]).toContain("connect-src 'self'");
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    const profile=page.getByRole("button",{name:"Buka profil"});
    await profile.focus();await page.keyboard.press("Enter");
    await page.getByRole("button",{name:/Data dan privasi/}).click();
    await page.getByRole("button",{name:/Cadangan terenkripsi/}).click();
    await expect(page.getByLabel("Kata sandi (minimal 12 karakter)")).toBeVisible();
    await page.reload();
    await page.getByRole("button",{name:"Coach Sein",exact:true}).click();
    await page.getByRole("button",{name:"AI Companion",exact:true}).click();
    await expect(page.getByRole("heading",{name:/Companion/i}).first()).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(errors).toEqual([]);expect(external).toEqual([]);
  });
}
