const configuredTime=(value?:string)=>value&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value)?value:undefined;

export function StayPolicy(){
  const checkIn=configuredTime(process.env.HOTEL_CHECK_IN_TIME);
  const checkOut=configuredTime(process.env.HOTEL_CHECK_OUT_TIME);
  const cancellation=process.env.HOTEL_CANCELLATION_POLICY?.trim();
  if(!checkIn&&!checkOut&&!cancellation) return null;
  return <aside className="panel mt-6" aria-label="Hotel stay policies">
    <h3>Hotel stay policies</h3>
    {checkIn&&<p>Check-in time {checkIn} IST</p>}
    {checkOut&&<p>Check-out time {checkOut} IST</p>}
    {cancellation&&<p className="request">{cancellation}</p>}
  </aside>;
}
