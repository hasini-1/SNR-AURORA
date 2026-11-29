import { safeEqual } from "@/lib/booking-access";
import { processNotifications } from "@/lib/notifications";
import { db } from "@/lib/db";
export async function POST(request:Request){
  const secret=process.env.NOTIFICATION_CRON_SECRET;
  if(!secret||secret.length<32||!safeEqual(request.headers.get("authorization")??"","Bearer "+secret)) return new Response(null,{status:401});
  const processed=await processNotifications();
  await db.bookingRateLimit.deleteMany({where:{window:{lt:new Date(Date.now()-86_400_000)}}});
  return Response.json({processed});
}
