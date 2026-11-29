import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { connection } from "next/server";
import PageUnavailable from "@/app/not-found";
import { CheckCircle2, Clock3 } from "lucide-react";
import { BookingActions } from "@/components/booking-actions";
import { bookingIdPattern, cookieName, validAccess } from "@/lib/booking-access";
import { dateLabel } from "@/lib/booking-input";
import { db } from "@/lib/db";
import { money } from "@/lib/catalog";

export const metadata={title:"Booking Summary",robots:{index:false,follow:false},referrer:"no-referrer" as const};
const labels={QUEUED:"Queued",PROCESSING:"Processing",ACCEPTED:"Accepted by the email provider",DELIVERED:"Delivered",RETRY:"Waiting for retry",FAILED:"Delivery unsuccessful",UNKNOWN:"Delivery status unknown",MOCK:"Development mock",UNCONFIGURED:"Email service unavailable"};
export default function Confirmation({params}:{params:Promise<{bookingId:string}>}){
  return <Suspense fallback={<section className="wrap section" aria-busy="true">Loading your booking summary…</section>}><BookingSummary params={params}/></Suspense>;
}
async function BookingSummary({params}:{params:Promise<{bookingId:string}>}){
  await connection();
  const {bookingId}=await params;
  if(!bookingIdPattern.test(bookingId)||!validAccess(bookingId,(await cookies()).get(cookieName(bookingId))?.value)) return <PageUnavailable/>;
  const booking=await db.booking.findUnique({where:{id:bookingId},include:{items:true,logs:{where:{channel:"EMAIL"},orderBy:{createdAt:"desc"},take:1}}});
  if(!booking) return <PageUnavailable/>;
  const confirmed=booking.status==="CONFIRMED";
  const title={CONFIRMED:"Booking confirmed",PENDING:"Booking request received",CANCELLED:"Booking cancelled"}[booking.status];
  const status=booking.status[0]+booking.status.slice(1).toLowerCase();
  const payment=booking.payment[0]+booking.payment.slice(1).toLowerCase();
  const email=booking.logs[0]?labels[booking.logs[0].status]:"Unavailable";
  const rows=[
    ["Reference",booking.id],["Guest",booking.name],
    ["Check-in",dateLabel(booking.checkIn)],["Check-out",dateLabel(booking.checkOut)],
    ["Stay",booking.nights+" night(s) · "+booking.adults+" adult(s), "+booking.children+" child(ren)"],
    ...booking.items.map(item=>[item.roomName,item.quantity+" room(s) · "+money(item.price)+"/night · "+money(Number(item.lineTotal))]),
    ["Original room subtotal",money(Number(booking.subtotal))],
    ...(booking.couponCode?[["Applied coupon",booking.couponCode],["Coupon discount","-"+money(Number(booking.discount))]]:[]),
    ...(Number(booking.fee)>0?[["Taxes / fees",money(Number(booking.fee))]]:[]),
    ["Final payable amount",money(Number(booking.total))],["Booking status",status],["Payment status",payment],["Email status",email],
  ];
  return <section className="section soft"><div className="wrap confirmation"><article className="panel confirmation-panel">
    {confirmed?<CheckCircle2 size={40} className="gold"/>:<Clock3 size={40} className="gold"/>}
    <p className="eyebrow">SNR Aurora Hotel · Guntur</p><h1>{title}</h1>
    <p className="lead">{confirmed?"Your room reservation is confirmed.":booking.status==="PENDING"?"The hotel needs to verify your stay before confirming the reservation.":"This reservation has been cancelled."}</p>
    <dl>{rows.map(([label,value])=><div className="summary-line" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <div className="actions confirmation-actions"><BookingActions title={title} id={booking.id} rows={rows}/><Link className="text-link" href="/">Back to Homepage</Link></div>
  </article></div></section>;
}
