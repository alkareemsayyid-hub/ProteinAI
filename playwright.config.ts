import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir:"./apps/web/tests/e2e",fullyParallel:false,workers:1,timeout:45000,
  use:{baseURL:"http://localhost:4173",headless:true,viewport:{width:390,height:844},launchOptions:process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]}:{}},
  webServer:{command:"npm run preview --workspace @protein-ai/web -- --host 127.0.0.1 --port 4173 --strictPort",url:"http://localhost:4173",timeout:30000,reuseExistingServer:false}
});
