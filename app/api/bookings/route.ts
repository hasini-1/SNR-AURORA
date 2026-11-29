import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { accessAge, cookieName, issueAccess } from "@/lib/booking-access";
import { bookingInput } from "@/lib/booking-input";
import { BookingError, createBooking, rateLimit } from "@/lib/reservations";
import { processNotifications } from "@/lib/notifications";

import { readBookingBody,bookingClient,verifyBookingOrigin } from "@/lib/booking-request";
import { CouponError } from "@/lib/coupons";
export async function POST(request:NextRequest) {
  try{
    verifyBookingOrigin(request);
    const key=z.uuid().safeParse(request.headers.get("idempotency-key"));
    if(!key.success||!request.headers.get("content-type")?.startsWith("application/json")) throw new BookingError("Invalid booking submission.",400,"INVALID_INPUT");
    const input=bookingInput.safeParse(await readBookingBody(request));
    if(!input.success) throw new BookingError(input.error.issues[0].message,400,"INVALID_INPUT");
    if(!process.env.DATABASE_URL||(process.env.BOOKING_ACCESS_SECRET?.length??0)<32) throw new BookingError("Booking submissions are temporarily unavailable.",503,"CONFIGURATION");
    await rateLimit(bookingClient(request));
    const result=await createBooking(input.data,key.data);
    const path="/booking/confirmation/"+result.id;
    const response=NextResponse.json({url:path},{status:result.created?201:200,headers:{"Cache-Control":"no-store"}});
    response.cookies.set(cookieName(result.id),issueAccess(result.id),{httpOnly:true,sameSite:"strict",secure:process.env.NODE_ENV==="production",path,maxAge:accessAge});
    if(result.created) after(async()=>{try{await processNotifications(result.id);}catch{console.error("Booking notification processing failed.");}});
    return response;
  }catch(error){
    if(error instanceof CouponError) return NextResponse.json({error:error.message,code:"COUPON_CHANGED"},{status:409});
    if(error instanceof BookingError) return NextResponse.json({error:error.message,code:error.code},{status:error.status,headers:error.status===429?{"Retry-After":"600"}:undefined});
    console.error("Booking persistence failed.",error instanceof Prisma.PrismaClientInitializationError?error.errorCode??error.name:error instanceof Error?error.name:"Unknown");
    return NextResponse.json({error:"Could not save your booking. Please try again."},{status:503});
  }
}
