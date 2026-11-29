import { NextRequest } from "next/server";
import { BookingError } from "./reservations";
const MAX_BODY=8192;
export async function readBookingBody(request:Request) {
  const reader=request.body?.getReader();
  if(!reader) throw new BookingError("Enter your booking details.",400,"INVALID_INPUT");
  const decoder=new TextDecoder();
  let size=0,body="";
  try{
    while(true){
      const {value,done}=await reader.read();
      if(done) break;
      size+=value.byteLength;
      if(size>MAX_BODY){await reader.cancel();throw new BookingError("Booking details are too large.",413,"BODY_LIMIT");}
      body+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(body+decoder.decode()) as unknown;
  }catch(error){
    if(error instanceof BookingError) throw error;
    throw new BookingError("Enter valid booking details.",400,"INVALID_INPUT");
  }
}
export function verifyBookingOrigin(request:NextRequest){
  const origin=process.env.BOOKING_ORIGIN||request.nextUrl.origin;
  if(request.headers.get("origin")!==origin) throw new BookingError("Open the booking form on the hotel website.",403,"ORIGIN");
}
export function bookingClient(request:Request){
  const header=process.env.BOOKING_CLIENT_IP_HEADER;
  return header?request.headers.get(header)?.split(",")[0]?.trim()||"unknown":"local";
}