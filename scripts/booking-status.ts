import "dotenv/config";
import { changeBookingStatus } from "../lib/reservations";
import { db } from "../lib/db";
import { bookingIdPattern } from "../lib/booking-access";
const [id,status]=process.argv.slice(2);
async function main(){
  if(!bookingIdPattern.test(id??"")||(status!=="CONFIRMED"&&status!=="CANCELLED")) throw new Error("Usage: npm run booking:status -- SNR-YYYY-NNNNNN CONFIRMED|CANCELLED");
  await changeBookingStatus(id,status);
  console.log(id,status);
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>db.$disconnect());
