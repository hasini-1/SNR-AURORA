import { spawn } from "node:child_process";
import { migrateTestDatabase } from "../test-database";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { rooms } from "../../lib/catalog";

async function serve() {
  const database=await PGlite.create();
  await migrateTestDatabase(database);
  for(const room of rooms) {
    await database.query('INSERT INTO "RoomType" (id,slug,name,"basePrice","updatedAt") VALUES ($1,$1,$2,$3,CURRENT_TIMESTAMP)',[room.slug,room.name,room.price]);
  }
  await database.exec(`INSERT INTO "Coupon" (id,code,"discountType","discountValue","startsAt","expiresAt",active,"updatedAt")
    VALUES ('isolated-browser-coupon','BROWSER10','PERCENTAGE',1000,'2000-01-01','2099-01-01',true,CURRENT_TIMESTAMP)`);
  const listener=new PGLiteSocketServer({db:database,host:"127.0.0.1",port:0,maxConnections:8});
  await listener.start();
  const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","localhost","--port","3123"],{
    stdio:"inherit",
    env:{...process.env,DATABASE_URL:"postgresql://postgres:postgres@"+listener.getServerConn()+"/postgres?connection_limit=1",
      BOOKING_ACCESS_SECRET:"playwright-local-test-only-booking-secret",
      BOOKING_ORIGIN:"http://localhost:3123",BOOKING_AUTO_CONFIRM:"false",BOOKING_FEE_BPS:"0",
      RESEND_API_KEY:"",WHATSAPP_ACCESS_TOKEN:"",BOOKING_CLIENT_IP_HEADER:""},
  });
  const stop=()=>app.kill();
  process.once("SIGINT",stop);
  process.once("SIGTERM",stop);
  app.once("exit",async code=>{await listener.stop();await database.close();process.exitCode=code??0;});
}
void serve().catch(error=>{console.error(error);process.exitCode=1;});
