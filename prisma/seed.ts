import "dotenv/config";
import { db } from "../lib/db";
import { rooms } from "../lib/catalog";
async function seed(){
  for(const {slug,name,price} of rooms) await db.roomType.upsert({where:{slug},update:{name,basePrice:price},create:{slug,name,basePrice:price}});
}
seed().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>db.$disconnect());
