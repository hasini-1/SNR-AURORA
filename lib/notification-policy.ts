import type { DeliveryStatus, NotificationChannel } from "@prisma/client";
export function failureState(channel:NotificationChannel,attempts:number,transient:boolean,uncertain:boolean):DeliveryStatus {
  if(uncertain&&channel==="WHATSAPP") return "UNKNOWN";
  if(transient&&attempts<5) return "RETRY";
  return uncertain?"UNKNOWN":"FAILED";
}
export const retryDelay=(attempts:number)=>Math.min(3_600_000,60_000*2**attempts);
