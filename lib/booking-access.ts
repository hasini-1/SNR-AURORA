import { createHmac, timingSafeEqual } from "node:crypto";
export const accessAge=60*60*24*30;
export const cookieName=(id:string)=>"snr-"+id;
export const bookingIdPattern=/^SNR-\d{4}-\d{6,}$/;
function signature(message:string,secret:string){return createHmac("sha256",secret).update(message).digest("base64url");}
export function safeEqual(a:string,b:string){const left=Buffer.from(a);const right=Buffer.from(b);return left.length===right.length&&timingSafeEqual(left,right);}
function accessSecret(){
  const secret=process.env.BOOKING_ACCESS_SECRET;
  if(!secret||secret.length<32) throw new Error("Booking access secret is unavailable.");
  return secret;
}
export function issueAccess(id:string,now=Date.now()){
  const expires=Math.floor(now/1000)+accessAge;
  return expires+"."+signature(id+":"+expires,accessSecret());
}
export function validAccess(id:string,token?:string,now?:number){
  if(!bookingIdPattern.test(id)||!token||!/^\d{10}\.[\w-]{43}$/.test(token)) return false;
  const [expires,mac]=token.split(".");
  return Number(expires)>Math.floor((now??Date.now())/1000)&&safeEqual(mac,signature(id+":"+expires,accessSecret()));
}
