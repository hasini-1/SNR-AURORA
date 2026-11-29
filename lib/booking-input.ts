import { z } from "zod";
import { rooms } from "./catalog";

const DAY = 86_400_000;
export function hotelToday(now = new Date()) { return new Date(now.getTime()+330*60_000).toISOString().slice(0,10); }
export function dateLabel(value:Date|string) {
  return new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(value));
}
export function nightCount(start:string,end:string) {
  return (Date.parse(end)-Date.parse(start))/DAY;
}
export const dates = z.object({checkIn:z.iso.date(),checkOut:z.iso.date()}).superRefine(({checkIn,checkOut},ctx)=>{
  if(checkIn<hotelToday()) ctx.addIssue({code:"custom",path:["checkIn"],message:"Choose today or a future check-in date."});
  const nights=nightCount(checkIn,checkOut);
  if(nights<1 || nights>90) ctx.addIssue({code:"custom",path:["checkOut"],message:"Choose a checkout date 1 to 90 nights after check-in."});
});
const text = (length:number)=>z.string().trim().max(length).refine(v=>!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v),"Remove unsupported control characters.");
export const guestInput=z.object({
  name:text(100).refine(v=>v.length>=2&&!/[\r\n]/.test(v),"Enter your full name."),
  email:z.email().max(254).trim(),
  phone:z.string().trim().max(30).regex(/^\+?[0-9 ()-]+$/).transform(v=>v.replace(/[ ()-]/g,"")).refine(v=>/^\+?\d{7,15}$/.test(v),"Enter a valid mobile number."),
  adults:z.number().int().min(1).max(100),
  children:z.number().int().min(0).max(100),
  requests:text(1000).optional(),
});
const roomSlugs=rooms.map(room=>room.slug);
export const roomInput=z.array(z.object({slug:z.enum(roomSlugs),quantity:z.number().int().min(1).max(20)})).min(1,"Add at least one room.").max(roomSlugs.length).refine(items=>new Set(items.map(i=>i.slug)).size===items.length,"Combine repeated room categories.");
export const couponCode=z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]{1,31}$/);
export const couponQuoteInput=z.object({dates,rooms:roomInput,couponCode});
export const bookingInput=z.object({dates,couponCode:couponCode.optional(),guest:guestInput,rooms:roomInput,expectedTotal:z.number().int().nonnegative()});
export type BookingInput=z.output<typeof bookingInput>;
export type RoomSelection=z.output<typeof roomInput>;
export type Rate={slug:string;name:string;price:number;inventoryKnown?:boolean};
export function calculate(rates:Rate[],selection:RoomSelection,nights:number,basisPoints:number,flatFee=0) {
  const items=selection.map(({slug,quantity})=>{
    const rate=rates.find(item=>item.slug===slug);
    if(!rate) throw new Error("Room category unavailable.");
    return {...rate,quantity,lineTotal:rate.price*quantity*nights};
  });
  const subtotal=items.reduce((sum,item)=>sum+item.lineTotal,0);
  const fee=Math.round(subtotal*basisPoints/10_000)+(items.length&&nights>0?flatFee:0);
  return {items,subtotal,fee,total:subtotal+fee,nights};
}
export function bookingStatus(policy:boolean, inventories:(number|null)[]) {
  return policy && inventories.every(v=>v!==null) ? "CONFIRMED" : "PENDING";
}
