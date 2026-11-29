import { providerStatus, verifyResend } from "@/lib/notifications";
export async function POST(request:Request){
  const secret=process.env.RESEND_WEBHOOK_SECRET;
  if(!secret) return new Response(null,{status:404});
  let event;
  try{event=verifyResend(await request.text(),request.headers,secret);}catch{return new Response(null,{status:401});}
  if(event.type==="email.delivered") await providerStatus("EMAIL",event.data.email_id,"DELIVERED");
  if(event.type==="email.bounced"||event.type==="email.failed") await providerStatus("EMAIL",event.data.email_id,"FAILED");
  return new Response(null,{status:204});
}
