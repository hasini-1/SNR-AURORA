"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { calculate, dateLabel, dates, guestInput, hotelToday, nightCount, roomInput, type Rate, type RoomSelection } from "@/lib/booking-input";
import { money } from "@/lib/catalog";

type Guest=z.input<typeof guestInput>;
const steps=["Rooms","Guest details","Review","Confirm"];
export function BookingForm({rates,initialRoom,ready,feeBps,flatFee,autoConfirm}:{rates:Rate[];initialRoom?:string;ready:boolean;feeBps:number;flatFee:number;autoConfirm:boolean}) {
  const [step,setStep]=useState(0);
  const [stay,setStay]=useState({checkIn:"",checkOut:""});
  const [selection,setSelection]=useState<RoomSelection>(roomInput.safeParse([{slug:initialRoom,quantity:1}]).data?.filter(item=>rates.some(rate=>rate.slug===item.slug))??[]);
  const [choice,setChoice]=useState(rates[0].slug);
  const [error,setError]=useState("");
  const [submitting,setSubmitting]=useState(false);
  const [requote,setRequote]=useState(false);
  const [code,setCode]=useState("");
  const [applied,setApplied]=useState<{code:string;discount:number}|null>(null);
  const [couponError,setCouponError]=useState("");
  const [applying,setApplying]=useState(false);
  const couponRequest=useRef<AbortController|null>(null);
  const key=useRef("");
  const pending=useRef(false);
  const router=useRouter();
  const heading=useRef<HTMLHeadingElement>(null);
  const {register,trigger,getValues,formState:{errors}}=useForm<Guest>({resolver:zodResolver(guestInput),defaultValues:{name:"",email:"",phone:"",adults:1,children:0,requests:""}});
  const nights=Math.max(0,nightCount(stay.checkIn,stay.checkOut)||0);
  const confirmation=autoConfirm&&selection.length>0&&selection.every(item=>rates.find(rate=>rate.slug===item.slug)?.inventoryKnown);
  const submitLabel=confirmation?"Confirm Booking":"Submit Booking Request";
  const quote=calculate(rates,selection,nights,feeBps,flatFee);
  const payable=quote.total-(applied?.discount??0);
  function clearCoupon(message=""){
    couponRequest.current?.abort();
    setApplying(false);
    setApplied(null);
    setCouponError(message);
  }
  function updateStay(nextStay:typeof stay){
    clearCoupon(applied?"Your stay changed. Apply the coupon again to check eligibility.":"");
    setStay(nextStay);
  }
  async function applyCoupon(){
    if(applying||submitting) return;
    if(!dates.safeParse(stay).success||!selection.length){
      setCouponError("Select rooms and valid stay dates before applying a coupon.");
      return;
    }
    const controller=new AbortController();
    couponRequest.current=controller;
    setApplying(true);
    setCouponError("");
    try{
      const response=await fetch("/api/bookings/coupon",{method:"POST",signal:controller.signal,headers:{"Content-Type":"application/json"},body:JSON.stringify({couponCode:code,dates:stay,rooms:selection})});
      const result=await response.json();
      if(controller.signal.aborted) return;
      if(!response.ok){setCouponError(result.error??"Could not apply the coupon.");return;}
      if(result.subtotal!==quote.subtotal||result.fee!==quote.fee){
        setCouponError("The room rates or fees changed. Restart the booking to review current prices.");
        setRequote(true);
        return;
      }
      setApplied({code:result.code,discount:result.discount});
      setCode(result.code);
    }catch{
      if(!controller.signal.aborted) setCouponError("Could not validate the coupon. Try again.");
    }finally{
      if(!controller.signal.aborted) setApplying(false);
    }
  }
  function go(next:number){setError("");setStep(next);requestAnimationFrame(()=>heading.current?.focus());}
  async function next() {
    if(step===0){
      const dateCheck=dates.safeParse(stay);
      const roomCheck=roomInput.safeParse(selection);
      if(!dateCheck.success || !roomCheck.success){setError(dateCheck.error?.issues[0]?.message==="Invalid ISO date"?"Select a check-in and check-out date.":dateCheck.error?.issues[0]?.message??roomCheck.error?.issues[0]?.message??"Check your selections.");return;}
    }
    if(step===1 && !await trigger(undefined,{shouldFocus:true})) return;
    go(step+1);
  }
  function change(slug:RoomSelection[number]["slug"],quantity:number) {
    clearCoupon(applied?"Your rooms changed. Apply the coupon again to check eligibility.":"");
    setSelection(items=>quantity===0?items.filter(i=>i.slug!==slug):items.some(i=>i.slug===slug)?items.map(i=>i.slug===slug?{...i,quantity}:i):[...items,{slug,quantity}]);
  }
  async function submit(){
    if(pending.current||applying) return;
    pending.current=true;setSubmitting(true);setError("");
    key.current ||= crypto.randomUUID();
    try {
      const response=await fetch("/api/bookings",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":key.current},body:JSON.stringify({dates:stay,guest:getValues(),rooms:selection,expectedTotal:payable,couponCode:applied?.code})});
      const result=await response.json();
      if(!response.ok){
        if(result.code==="COUPON_CHANGED"){
          clearCoupon((result.error??"This coupon is no longer eligible.")+" Review the updated total before submitting again.");
          go(2);
        }else setError(result.error??"Could not submit your booking.");
        if(result.code==="PRICE_CHANGED") setRequote(true);
        if(response.status===409 || response.status===400) key.current="";
        return;
      }
      router.push(result.url);
    }catch{setError("The connection was interrupted. Submit again to safely retry.");}
    finally{pending.current=false;setSubmitting(false);}
  }
  const guest=getValues();
  return <div className="booking-layout"><div className="panel booking-main"><ol className="steps" aria-label="Booking progress">{steps.map((name,i)=><li key={name} aria-current={step===i?"step":undefined}><span>{step>i?<Check size={14}/>:i+1}</span>{name}</li>)}</ol>
    <h2 ref={heading} tabIndex={-1}>{["Choose rooms & dates","Guest details","Review your booking",confirmation?"Confirm your booking":"Submit your booking request"][step]}</h2>
    <form noValidate onSubmit={event=>{event.preventDefault();void(step<3?next():submit());}}>
    {step===0&&<>
      <div className="fields"><label>Check-in<input type="date" required min={hotelToday()} value={stay.checkIn} onChange={e=>updateStay({...stay,checkIn:e.target.value})}/></label><label>Check-out<input type="date" required min={stay.checkIn||hotelToday()} value={stay.checkOut} onChange={e=>updateStay({...stay,checkOut:e.target.value})}/></label></div>
      <div className="room-picker"><label>Room category<select value={choice} onChange={e=>setChoice(e.target.value)}>{rates.map(rate=><option key={rate.slug} value={rate.slug}>{rate.name} · {money(rate.price)} / night</option>)}</select></label><button className="button button-outline" type="button" disabled={(selection.find(item=>item.slug===choice)?.quantity??0)>=20} onClick={()=>change(choice as RoomSelection[number]["slug"],(selection.find(item=>item.slug===choice)?.quantity??0)+1)}><Plus size={16}/> Add room</button></div>
      {selection.length===0&&<p className="muted">Add one or more room categories to continue.</p>}
      {selection.map(item=><div className="selection" key={item.slug}><strong>{rates.find(r=>r.slug===item.slug)?.name}</strong><label>Rooms<select value={item.quantity} aria-label={"Number of rooms for "+item.slug} onChange={e=>change(item.slug,Number(e.target.value))}>{Array.from({length:20},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label><button type="button" aria-label={"Remove "+item.slug} className="icon" onClick={()=>change(item.slug,0)}><Trash2 size={17}/></button></div>)}
    </>}
    {step===1&&<div className="fields guest-fields">
      <label>Full name<input autoComplete="name" required {...register("name")}/>{errors.name&&<span className="error">{errors.name.message}</span>}</label>
      <label>Email<input type="email" autoComplete="email" required {...register("email")}/>{errors.email&&<span className="error">{errors.email.message}</span>}</label>
      <label>Mobile number<input type="tel" autoComplete="tel" required {...register("phone")}/>{errors.phone&&<span className="error">{errors.phone.message}</span>}</label>
      <div className="fields counts"><label>Adults<input type="number" min="1" max="100" required {...register("adults",{valueAsNumber:true})}/>{errors.adults&&<span className="error">{errors.adults.message}</span>}</label><label>Children<input type="number" min="0" max="100" {...register("children",{valueAsNumber:true})}/>{errors.children&&<span className="error">{errors.children.message}</span>}</label></div>
      <label className="wide">Special requests (optional)<textarea rows={3} maxLength={1000} {...register("requests")}/>{errors.requests&&<span className="error">{errors.requests.message}</span>}</label>
    </div>}
    {step>=2&&<div className="review"><h3>SNR Aurora Hotel</h3><p>{dateLabel(stay.checkIn)} to {dateLabel(stay.checkOut)} · {nights} {nights===1?"night":"nights"}</p><h3>Guest details</h3><p>{guest.name}<br/>{guest.email}<br/>{guest.phone}<br/>{guest.adults} adults · {guest.children} children</p>{guest.requests&&<p className="request">Special requests<br/>{guest.requests}</p>}<h3>Booking &amp; payment</h3><p>Payment status: <strong>Unpaid</strong><br/>Booking status: <strong>Awaiting submission</strong></p><p className="muted">{confirmation?"The hotel will confirm your booking if the requested rooms are still available.":"Your submission will be saved as a pending request for the hotel."}</p>{!ready&&<p className="error" role="status">Booking submissions are temporarily unavailable. Check back later.</p>}</div>}
    {error&&<p className="error form-error" role="alert">{error}</p>}{requote&&<Link className="text-link" href="/booking">Start again with updated rates</Link>}
    <div className="actions step-actions">{step>0&&<button className="button button-outline" type="button" disabled={submitting} onClick={()=>go(step-1)}>Back</button>}<button className="button" disabled={submitting||applying||step===3&&(!ready||requote)}>{step===3?(submitting?"Submitting…":submitLabel):step===2?"Continue to Submit":"Continue"}</button></div>
    </form></div>
    <aside className="panel stay-summary" aria-label="Stay summary"><CalendarDays className="gold"/><h2>Your stay</h2><p className="muted">{nights?nights+" "+(nights===1?"night":"nights"):"Choose your dates"}</p><div aria-live="polite">{quote.items.map(item=><div className="summary-line" key={item.slug}><div><strong>{item.name} × {item.quantity}</strong><small>{money(item.price)} / room / night</small></div><span>{money(item.lineTotal)}</span></div>)}
    <div className="summary-line"><span>Original room subtotal</span><span>{money(quote.subtotal)}</span></div>{(feeBps>0||flatFee>0)&&<div className="summary-line"><span>Taxes / fees</span><span>{money(quote.fee)}</span></div>}    </div>
    <form className="coupon-entry" aria-label="Have a coupon code?" onSubmit={event=>{event.preventDefault();void applyCoupon();}}>
      <h3>Have a coupon code?</h3>
      <div className="room-picker">
        <label>Coupon code<input autoComplete="off" maxLength={32} value={code} disabled={Boolean(applied)||applying||submitting} onChange={event=>setCode(event.target.value)}/></label>
        {applied?<button type="button" className="button button-outline" disabled={submitting} onClick={()=>{clearCoupon();setCode("");}}>Remove coupon</button>:<button className="button button-outline" disabled={!code.trim()||applying||submitting||!ready}>{applying?"Applying...":"Apply"}</button>}
      </div>
      {applied&&<p className="text-link" role="status">{applied.code} applied. You saved {money(applied.discount)}.</p>}
      {couponError&&<p className="error" role="alert">{couponError}</p>}
    </form>
    <div aria-live="polite">
      {applied&&<div className="summary-line"><span>Coupon discount <small>{applied.code}</small></span><span>-{money(applied.discount)}</span></div>}
      <div className="summary-line total"><strong>Final payable amount</strong><strong>{money(payable)}</strong></div>
    </div></aside>
  </div>;
}
