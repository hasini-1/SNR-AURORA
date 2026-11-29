import { dateLabel } from "./booking-input";
import { money } from "./catalog";
import { contact } from "./contact";

export type MessageBooking={
  id:string;name:string;email:string;phone:string;checkIn:Date;checkOut:Date;nights:number;adults:number;children:number;
  requests:string|null;couponCode?:string|null;discount?:bigint;subtotal:bigint;fee:bigint;total:bigint;payment:string;createdAt:Date;
  items:{roomName:string;quantity:number;price:number;lineTotal:bigint}[];
};
const escape=(value:string)=>value.replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]!));
const val=(value:bigint)=>money(Number(value));
const roomLine=(item:MessageBooking["items"][number])=>item.roomName+" · "+item.quantity+" room(s) · "+money(item.price)+"/night · "+val(item.lineTotal);
const closing=["Thank you for choosing SNR Aurora Hotel.","We look forward to welcoming you.","Warm regards,","Team SNR Aurora Hotel","Guntur, Andhra Pradesh"];
export function emailContent(b:MessageBooking,confirmed:boolean) {
  const title=confirmed?"Booking Confirmed":"Booking Request Received";
  const intro=confirmed?"Your reservation at SNR Aurora Hotel is confirmed.":"We received your request. The hotel needs to verify your stay before confirming the reservation.";
  const entries=[
    ["Booking reference",b.id],["Booking status",confirmed?"CONFIRMED":"PENDING"],
    ["Check-in",dateLabel(b.checkIn)],["Check-out",dateLabel(b.checkOut)],["Nights",String(b.nights)],
    ["Guests",b.adults+" adult(s), "+b.children+" child(ren)"],
    ...b.items.map(item=>["Room",roomLine(item)]),
    ["Original room subtotal",val(b.subtotal)],...(b.couponCode?[["Applied coupon",b.couponCode],["Coupon discount","-"+val(b.discount??BigInt(0))]]:[]),...(b.fee?[["Taxes / fees",val(b.fee)]]:[]),
    ["Final payable amount",val(b.total)],["Payment status",b.payment],
    ...(b.requests?[["Special requests",b.requests]]:[]),
    ...(contact.phone?[["Hotel phone",contact.phone]]:[]),...(contact.email?[["Hotel email",contact.email]]:[]),
  ];
  const htmlRows=entries.map(([label,value])=>'<tr><th scope="row" align="left" style="padding:9px 8px;border-bottom:1px solid #dde4e1">'+escape(label)+'</th><td style="padding:9px 8px;border-bottom:1px solid #dde4e1;overflow-wrap:anywhere">'+escape(value).replace(/\r?\n/g,"<br>")+'</td></tr>').join("");
  return {
    subject:title+" | SNR Aurora Hotel | "+b.id,
    text:["Dear "+b.name+",",intro,...entries.map(([label,value])=>label+": "+value),...closing].join("\n\n"),
    html:'<!doctype html><html lang="en"><body style="margin:0;background:#f5f5f2;font:16px Arial,sans-serif;color:#202c2b"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:16px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:white"><tr><td style="background:#204a49;color:white;padding:24px;border-bottom:4px solid #d6a15e"><p>SNR AURORA HOTEL</p><h1 style="margin:0;font-family:Georgia,serif">'+title+'</h1></td></tr><tr><td style="padding:24px"><p>Dear '+escape(b.name)+',</p><p>'+intro+'</p><table width="100%" cellpadding="0" cellspacing="0">'+htmlRows+'</table><p>'+closing.join("<br>")+'</p></td></tr></table></td></tr></table></body></html>',
  };
}
const clean=(s:string)=>s.replace(/\s+/g," ").trim()||"None";
export function whatsappContent(b:MessageBooking,{recipient,name,language,status="CONFIRMED",billing=false}:{recipient:string;name:string;language:string;status?:"PENDING"|"CONFIRMED";billing?:boolean}){
  const created=new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"}).format(b.createdAt)+" IST";
  const values=[b.id,b.name,b.phone,b.email,dateLabel(b.checkIn),dateLabel(b.checkOut),String(b.nights),String(b.adults),String(b.children),b.items.map(item=>item.roomName+" — Quantity: "+item.quantity+"; Price per night: "+money(item.price)+"; Subtotal: "+val(item.lineTotal)).join(" | "),val(b.total),b.payment,status,(b.requests??"None").slice(0,160),created];
  if(billing) values.push(val(b.subtotal),b.couponCode??"None",val(b.discount??BigInt(0)),val(b.fee));
  return {messaging_product:"whatsapp",to:recipient,type:"template",template:{name,language:{code:language},components:[{type:"body",parameters:values.map(value=>({type:"text",text:clean(value)}))}]}};
}
