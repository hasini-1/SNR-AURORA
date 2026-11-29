"use client";
export default function BookingError({reset}:{reset:()=>void}){return <section className="wrap section"><h1>Booking temporarily unavailable</h1><p className="lead">Please try loading the booking page again.</p><button className="button" onClick={reset}>Try again</button></section>;}
