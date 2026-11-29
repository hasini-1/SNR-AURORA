import { StayPolicy } from "@/components/stay-policy";
import { connection } from "next/server";
import { BookingForm } from "@/components/booking-form";
import { getRates, bookingPolicy } from "@/lib/rates";
export const metadata={title:"Book Your Stay"};
export default async function BookingPage({searchParams}:{searchParams:Promise<{room?:string}>}) {
  await connection();
  const {room}=await searchParams;
  const {rates,ready}=await getRates();
  const {feeBps,flatFee,autoConfirm}=bookingPolicy();
  return <section className="section soft booking-section"><div className="wrap"><p className="eyebrow">SNR Aurora Hotel · Guntur</p><h1>Book Your Stay</h1><p className="lead">Choose your rooms and dates, then review your stay before submitting.</p>{rates.length?<BookingForm key={room} rates={rates} initialRoom={room} ready={ready} feeBps={feeBps} flatFee={flatFee} autoConfirm={autoConfirm}/>:<p className="panel">Room categories are currently unavailable.</p>}<StayPolicy/></div></section>;
}
