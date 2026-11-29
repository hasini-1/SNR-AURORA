import { createHmac } from "node:crypto";
import { z } from "zod";
import { safeEqual } from "@/lib/booking-access";
import { providerStatus } from "@/lib/notifications";
const body=z.object({entry:z.array(z.object({changes:z.array(z.object({value:z.object({statuses:z.array(z.object({id:z.string(),status:z.string()})).optional()})}))}))});
export async function GET(request:Request){
  const token=process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  const params=new URL(request.url).searchParams;
  if(!token||params.get("hub.mode")!=="subscribe"||!safeEqual(params.get("hub.verify_token")??"",token)) return new Response(null,{status:403});
  return new Response(params.get("hub.challenge"));
}
export async function POST(request:Request){
  const secret=process.env.WHATSAPP_APP_SECRET;
  if(!secret) return new Response(null,{status:404});
  const bytes=Buffer.from(await request.arrayBuffer());
  const signature="sha256="+createHmac("sha256",secret).update(bytes).digest("hex");
  if(!safeEqual(signature,request.headers.get("x-hub-signature-256")??"")) return new Response(null,{status:401});
  let data;
  try{data=body.safeParse(JSON.parse(bytes.toString()));}catch{return new Response(null,{status:400});}
  if(!data.success) return new Response(null,{status:400});
  for(const entry of data.data.entry) for(const change of entry.changes) for(const status of change.value.statuses??[]){
    if(status.status==="delivered"||status.status==="read") await providerStatus("WHATSAPP",status.id,"DELIVERED");
    if(status.status==="failed") await providerStatus("WHATSAPP",status.id,"FAILED");
  }
  return new Response(null,{status:204});
}
