import { NextRequest,NextResponse } from "next/server";
import { calculate,couponQuoteInput,nightCount } from "@/lib/booking-input";
import { CouponError,couponDiscount } from "@/lib/coupons";
import { db } from "@/lib/db";
import { bookingPolicy } from "@/lib/rates";
import { BookingError,rateLimit } from "@/lib/reservations";
import { readBookingBody,bookingClient,verifyBookingOrigin } from "@/lib/booking-request";

export async function POST(request:NextRequest){
  try{
    verifyBookingOrigin(request);
    if(!request.headers.get("content-type")?.startsWith("application/json")) throw new BookingError("Enter a valid coupon code.",400,"INVALID_INPUT");
    const input=couponQuoteInput.safeParse(await readBookingBody(request));
    if(!input.success) throw new BookingError("Enter a valid coupon code and select valid rooms and dates.",400,"INVALID_INPUT");
    await rateLimit("coupon:"+bookingClient(request),Date.now(),"coupon");
    const {couponCode,dates,rooms}=input.data;
    const roomTypes=await db.roomType.findMany({where:{slug:{in:rooms.map(item=>item.slug)},active:true},select:{slug:true,name:true,basePrice:true}});
    if(roomTypes.length!==rooms.length) throw new BookingError("A selected room is currently unavailable.",409,"UNAVAILABLE");
    const {feeBps,flatFee}=bookingPolicy();
    const quote=calculate(roomTypes.map(room=>({...room,price:room.basePrice})),rooms,nightCount(dates.checkIn,dates.checkOut),feeBps,flatFee);
    const coupon=await db.coupon.findUnique({where:{code:couponCode}});
    const discount=couponDiscount(coupon,quote.subtotal);
    return NextResponse.json({code:couponCode,subtotal:quote.subtotal,fee:quote.fee,discount,total:quote.total-discount},{headers:{"Cache-Control":"no-store"}});
  }catch(error){
    if(error instanceof CouponError) return NextResponse.json({error:error.message},{status:422});
    if(error instanceof BookingError) return NextResponse.json({error:error.message},{status:error.status});
    console.error("Coupon quote failed.");
    return NextResponse.json({error:"Coupon validation is temporarily unavailable."},{status:503});
  }
}
