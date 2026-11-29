import "dotenv/config";
import { setTimeout as delay } from "node:timers/promises";
import { db } from "../lib/db";
import { processNotifications } from "../lib/notifications";

const stop=new AbortController();
process.once("SIGINT",()=>stop.abort());
process.once("SIGTERM",()=>stop.abort());

async function run(){
  const processed=await processNotifications();
  await db.bookingRateLimit.deleteMany({where:{window:{lt:new Date(Date.now()-86_400_000)}}});
  console.log("Notification jobs checked:",processed);
}

async function main(){
  if(!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
  if(!process.argv.includes("--watch")) return run();
  while(!stop.signal.aborted){
    try{await run();}
    catch{console.error("Notification worker pass failed. Will retry.");}
    await delay(60_000,undefined,{signal:stop.signal}).catch(error=>{
      if(error.name!=="AbortError") throw error;
    });
  }
}
main().catch(()=>{console.error("Notification worker could not complete.");process.exitCode=1;}).finally(()=>db.$disconnect());
