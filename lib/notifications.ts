import { Resend } from "resend";
import type { DeliveryStatus, NotificationLog } from "@prisma/client";
import { db } from "./db";
import { emailContent, whatsappContent, type MessageBooking } from "./notification-content";
import { failureState, retryDelay } from "./notification-policy";

type Outcome={status:DeliveryStatus;providerId?:string;lastError?:string};
function failure(job:NotificationLog,code:string,transient:boolean,uncertain=false):Outcome{
  return {status:failureState(job.channel,job.attempts,transient,uncertain),lastError:code};
}
function unconfigured():Outcome{
  return process.env.NODE_ENV!=="production"&&process.env.NOTIFICATION_DEV_MOCK==="true"?
    {status:"MOCK",lastError:"Development mock. No provider contacted."}:{status:"UNCONFIGURED",lastError:"Provider credentials or recipient unavailable."};
}
async function send(job:NotificationLog,booking:MessageBooking):Promise<Outcome>{
  if(job.channel==="EMAIL"){
    const key=process.env.RESEND_API_KEY,from=process.env.EMAIL_FROM;
    if(!key||!from) return unconfigured();
    const content=emailContent(booking,job.kind==="CONFIRMED");
    const response=await fetch("https://api.resend.com/emails",{method:"POST",signal:AbortSignal.timeout(12_000),
      headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"booking-"+job.id},
      body:JSON.stringify({from,to:[job.recipient],...content})});
    if(!response.ok) return failure(job,"RESEND_HTTP_"+response.status,[409,429].includes(response.status)||response.status>=500,response.status>=500);
    const result=await response.json();
    if(typeof result.id!=="string") return failure(job,"RESEND_MISSING_ID",true,true);
    return {status:"ACCEPTED",providerId:result.id};
  }
  const token=process.env.WHATSAPP_ACCESS_TOKEN,id=process.env.WHATSAPP_PHONE_NUMBER_ID;
  const billingTemplate=job.kind==="PENDING"?process.env.WHATSAPP_PENDING_BILLING_TEMPLATE_NAME:process.env.WHATSAPP_CONFIRMED_BILLING_TEMPLATE_NAME;
  if(booking.couponCode&&!billingTemplate) return unconfigured();
  const legacyName=job.kind==="PENDING"?process.env.WHATSAPP_PENDING_TEMPLATE_NAME:process.env.WHATSAPP_CONFIRMED_TEMPLATE_NAME||process.env.WHATSAPP_TEMPLATE_NAME;
  const name=billingTemplate||legacyName;
  const language=process.env.WHATSAPP_TEMPLATE_LANGUAGE;
  const version=process.env.WHATSAPP_GRAPH_API_VERSION;
  if(!token||!id||!name||!language||!version||!/^\d+$/.test(id)||!/^v\d+\.\d+$/.test(version)||!/^\d{7,15}$/.test(job.recipient)) return unconfigured();
  const response=await fetch("https://graph.facebook.com/"+version+"/"+id+"/messages",{method:"POST",signal:AbortSignal.timeout(12_000),
    headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(whatsappContent(booking,{recipient:job.recipient,name,language,billing:Boolean(billingTemplate),status:job.kind==="PENDING"?"PENDING":"CONFIRMED"}))});
  const data=await response.json();
  if(!response.ok) return failure(job,"META_HTTP_"+response.status,response.status===429||[130429,131056].includes(data.error?.code),response.status>=500);
  const providerId=data.messages?.[0]?.id;
  return typeof providerId==="string"?{status:"ACCEPTED",providerId}:failure(job,"META_MISSING_ID",false,true);
}
export async function processNotifications(bookingId?:string){
  const now=new Date();
  const leaseExpired=new Date(now.getTime()-120_000);
  await db.notificationLog.updateMany({where:{bookingId,status:"PROCESSING",updatedAt:{lt:leaseExpired},OR:[{channel:"WHATSAPP"},{attempts:{gte:5}},{createdAt:{lt:new Date(now.getTime()-23*3_600_000)}}]},data:{status:"UNKNOWN",lastError:"Delivery attempt interrupted."}});
  await db.notificationLog.updateMany({where:{bookingId,channel:"EMAIL",status:"RETRY",createdAt:{lt:new Date(now.getTime()-23*3_600_000)}},data:{status:"UNKNOWN",lastError:"Email idempotency window expired."}});
  const jobs=await db.notificationLog.findMany({
    where:{bookingId,OR:[{status:{in:["QUEUED","RETRY"]},nextAttempt:{lte:now}},{channel:"EMAIL",status:"PROCESSING",updatedAt:{lt:leaseExpired}}]},
    orderBy:{nextAttempt:"asc"},take:15,include:{booking:{include:{items:true}}},
  });
  await Promise.all(jobs.map(async job=>{
    const claim=await db.notificationLog.updateMany({where:{id:job.id,status:job.status,attempts:job.attempts},data:{status:"PROCESSING",attempts:{increment:1}}});
    if(!claim.count) return;
    const attempt={...job,attempts:job.attempts+1};
    let result:Outcome;
    try{
      const current=await db.booking.findUnique({where:{id:job.bookingId},select:{status:true}});
      result=(current?.status===job.kind||(current?.status==="CONFIRMED"&&job.kind==="PENDING"))?await send(attempt,job.booking):{status:"FAILED",lastError:"Booking status changed."};
    }catch{result=failure(attempt,"PROVIDER_RESULT_UNKNOWN",true,true);}
    await db.notificationLog.updateMany({where:{id:job.id,status:"PROCESSING",attempts:attempt.attempts},data:{...result,lastError:result.lastError??null,nextAttempt:new Date(Date.now()+retryDelay(attempt.attempts))}});
  }));
  return jobs.length;
}
export function verifyResend(payload:string,headers:Headers,secret:string){
  return new Resend("webhook-verification").webhooks.verify({payload,webhookSecret:secret,headers:{
    id:headers.get("svix-id")??"",timestamp:headers.get("svix-timestamp")??"",signature:headers.get("svix-signature")??"",
  }});
}
export async function providerStatus(channel:"EMAIL"|"WHATSAPP",providerId:string,status:"DELIVERED"|"FAILED"){
  const where={channel,providerId,status:status==="DELIVERED"?{in:["ACCEPTED","FAILED"] as DeliveryStatus[]}:"ACCEPTED" as const};
  await db.notificationLog.updateMany({where,data:{status,lastError:status==="FAILED"?"Provider reported delivery failure.":null}});
}
