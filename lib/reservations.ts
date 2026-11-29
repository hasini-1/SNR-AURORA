import { CouponError,reserveCoupon } from "./coupons";
import { createHash } from "node:crypto";
import { Prisma, type BookingStatus, type RoomType } from "@prisma/client";
import { bookingStatus, calculate, hotelToday, nightCount, type BookingInput } from "./booking-input";
import { db } from "./db";
import { bookingPolicy } from "./rates";

export class BookingError extends Error {
  constructor(message:string,public status:number,public code:string){super(message);}
}
type Transaction=Prisma.TransactionClient;
const hash=(value:string)=>createHash("sha256").update(value).digest("hex");
// Serialize booking creation and status changes across every app instance in PostgreSQL.
async function reservationLock(tx:Transaction) {
  await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(72190371)`;
}
async function assertInventory(tx:Transaction,rooms:{room:RoomType;quantity:number}[],checkIn:Date,checkOut:Date) {
  for(const {room,quantity} of rooms){
    if(room.inventory===null) continue;
    const [{peak}]=await tx.$queryRaw<{peak:bigint}[]>`
      SELECT COALESCE(MAX(t.used),0)::bigint AS peak
      FROM (
        SELECT SUM(i.quantity) AS used
        FROM generate_series(${checkIn}::date, ${checkOut}::date-1, interval '1 day') AS stay(day)
        LEFT JOIN "Booking" b ON b.status='CONFIRMED' AND b."checkIn"<=stay.day AND b."checkOut">stay.day
        LEFT JOIN "BookingItem" i ON i."bookingId"=b.id AND i."roomId"=${room.id}
        GROUP BY stay.day
      ) AS t`;
    if(Number(peak)+quantity>room.inventory) throw new BookingError(room.name+" is unavailable in the requested quantity for these dates.",409,"UNAVAILABLE");
  }
}
function assertOccupancy(rooms:{room:RoomType;quantity:number}[],guests:number){
  if(rooms.some(({room})=>room.maxOccupancy===null)) return;
  const limit=rooms.reduce((sum,{room,quantity})=>sum+(room.maxOccupancy??0)*quantity,0);
  if(guests>limit) throw new BookingError("The selected rooms cannot accommodate this number of guests.",409,"OCCUPANCY");
}
function jobs(status:BookingStatus,email:string){
  if(status==="CANCELLED") return [];
  const data:Prisma.NotificationLogCreateWithoutBookingInput[]=[{kind:status,channel:"EMAIL",recipient:email}];
  data.push({kind:status,channel:"WHATSAPP",recipient:process.env.HOTEL_MANAGER_WHATSAPP?.replace(/^\+/,"")??""});
  return data;
}
export async function createBooking(input:BookingInput,key:string,options:{autoConfirm:boolean;feeBps:number;flatFee?:number}=bookingPolicy()){
  const selection=[...input.rooms].sort((a,b)=>a.slug.localeCompare(b.slug));
  const idempotency=hash(key);
  const payloadHash=hash(JSON.stringify({...input,rooms:selection}));
  return db.$transaction(async tx=>{
    await reservationLock(tx);
    const old=await tx.booking.findUnique({where:{idempotency},select:{id:true,payloadHash:true}});
    if(old){
      if(old.payloadHash!==payloadHash) throw new BookingError("This submission key belongs to a different booking request.",409,"KEY_REUSED");
      return {id:old.id,created:false};
    }
    const roomTypes=await tx.roomType.findMany({where:{slug:{in:selection.map(r=>r.slug)},active:true}});
    const selected=selection.map(({slug,quantity})=>{
      const room=roomTypes.find(room=>room.slug===slug);
      if(!room) throw new BookingError("A selected room is currently unavailable.",409,"UNAVAILABLE");
      return {room,quantity};
    });
    assertOccupancy(selected,input.guest.adults+input.guest.children);
    const checkIn=new Date(input.dates.checkIn),checkOut=new Date(input.dates.checkOut);
    const quote=calculate(roomTypes.map(r=>({slug:r.slug,name:r.name,price:r.basePrice})),selection,nightCount(input.dates.checkIn,input.dates.checkOut),options.feeBps,options.flatFee);
    const coupon=input.couponCode?await reserveCoupon(tx,input.couponCode,quote.subtotal):null;
    const total=quote.total-(coupon?.discount??0);
    if(coupon&&total!==input.expectedTotal) throw new CouponError("The coupon or booking total changed. Apply the coupon again and review the updated total.");
    if(total!==input.expectedTotal) throw new BookingError("The booking total changed. Review the updated rates before submitting.",409,"PRICE_CHANGED");
    await assertInventory(tx,selected,checkIn,checkOut);
    const status=bookingStatus(options.autoConfirm,selected.map(({room})=>room.inventory));
    const year=Number(hotelToday().slice(0,4));
    const sequence=await tx.bookingSequence.upsert({where:{year},create:{year,value:1},update:{value:{increment:1}}});
    const id="SNR-"+year+"-"+String(sequence.value).padStart(6,"0");
    const {name,email,phone,adults,children,requests}=input.guest;
    await tx.booking.create({data:{
      id,idempotency,payloadHash,name,email,phone,adults,children,requests,checkIn,checkOut,status,
      nights:quote.nights,subtotal:quote.subtotal,fee:quote.fee,total,...coupon,
      items:{create:selected.map(({room,quantity},i)=>({roomId:room.id,roomName:room.name,quantity,price:room.basePrice,lineTotal:quote.items[i].lineTotal}))},
      logs:{create:jobs(status,email)},
    }});
    return {id,created:true};
  },{isolationLevel:"ReadCommitted",timeout:12_000,maxWait:5_000});
}
export async function changeBookingStatus(id:string,status:"CONFIRMED"|"CANCELLED"){
  return db.$transaction(async tx=>{
    await reservationLock(tx);
    const booking=await tx.booking.findUnique({where:{id},include:{items:{include:{room:true}}}});
    if(!booking) throw new BookingError("Booking not found.",404,"NOT_FOUND");
    if(booking.status===status) return;
    if(booking.status==="CANCELLED") throw new BookingError("Cancelled bookings cannot be reopened.",409,"INVALID_STATUS");
    if(status==="CONFIRMED"){
      if(!bookingPolicy().autoConfirm) throw new BookingError("Confirmation requires the hotel booking policy to allow unpaid bookings.",409,"POLICY");
      if(booking.checkIn.toISOString().slice(0,10)<hotelToday()||booking.items.some(({room})=>room.inventory===null||!room.active)) throw new BookingError("Inventory or dates must be verified before confirmation.",409,"UNAVAILABLE");
      assertOccupancy(booking.items,booking.adults+booking.children);
      await assertInventory(tx,booking.items,booking.checkIn,booking.checkOut);
    }
    await tx.booking.update({where:{id},data:{status,logs:{create:jobs(status,booking.email)}}});
    if(status==="CANCELLED"&&booking.couponId) await tx.coupon.update({where:{id:booking.couponId},data:{usedCount:{decrement:1}}});
    if(status==="CANCELLED") await tx.notificationLog.updateMany({where:{bookingId:id,kind:{not:status},status:{in:["QUEUED","RETRY","UNCONFIGURED"]}},data:{status:"FAILED",lastError:"Booking status changed."}});
  },{isolationLevel:"ReadCommitted",timeout:12_000,maxWait:5_000});
}
export async function rateLimit(client:string,now=Date.now(),scope="booking"){
  const window=new Date(Math.floor(now/600_000)*600_000);
  const prefix=scope==="booking"?"":scope+":";
  const keys=[{key:prefix+"global",max:100},{key:prefix+"client:"+hash(client),max:12}];
  return db.$transaction(async tx=>{
    for(const {key,max} of keys){
      const row=await tx.bookingRateLimit.upsert({where:{key_window:{key,window}},create:{key,window},update:{count:{increment:1}}});
      if(row.count>max) throw new BookingError("Too many booking attempts. Try again in a few minutes.",429,"RATE_LIMIT");
    }
  });
}
