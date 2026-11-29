import { defineConfig } from "@playwright/test";
export default defineConfig({
  workers:1,
  testDir:"./tests/browser",
  use:{baseURL:"http://localhost:3123",channel:process.env.PLAYWRIGHT_CHANNEL||undefined},
  webServer:{command:"node --import tsx tests/browser/server.ts",url:"http://localhost:3123",reuseExistingServer:false,timeout:60_000},
  projects:[
    {name:"mobile",use:{viewport:{width:390,height:844},hasTouch:true,isMobile:true}},
    {name:"tablet",use:{viewport:{width:768,height:1024},hasTouch:true}},
    {name:"desktop",use:{viewport:{width:1440,height:1000}}},
  ],
});
