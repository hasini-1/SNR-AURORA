import assert from "node:assert/strict";
import test from "node:test";
import { calculate, dates, bookingStatus, hotelToday } from "../lib/booking-input";
import { rooms } from "../lib/catalog";
import { issueAccess, validAccess, accessAge } from "../lib/booking-access";
import { emailContent, whatsappContent, type MessageBooking } from "../lib/notification-content";
import { failureState } from "../lib/notification-policy";

test("all five rates are stored in paise and match the hotel brief",()=>{
  assert.deepEqual(rooms.map(r=>r.price),[249900,299900,399900,499900,699900]);
});
test("multiple room categories, quantities, nights and fees are calculated in paise",()=>{
  const quote=calculate(rooms,[{slug:"standard",quantity:1},{slug:"executive",quantity:2}],2,1250);
  assert.deepEqual(quote.items.map(i=>i.lineTotal),[499800,1199600]);
  assert.equal(quote.subtotal,1699400);
  assert.equal(quote.total,1911825);
});
test("dates are real, future, and checkout must follow check-in",()=>{
  const today=hotelToday();
  assert.equal(dates.safeParse({checkIn:today,checkOut:today}).success,false);
  assert.equal(dates.safeParse({checkIn:"2099-02-30",checkOut:"2099-03-02"}).success,false);
  assert.equal(dates.safeParse({checkIn:"2000-01-01",checkOut:"2000-01-03"}).success,false);
  assert.equal(dates.safeParse({checkIn:"2099-01-01",checkOut:"2099-01-03"}).success,true);
});
test("unconfigured policy or any unknown inventory requires pending status",()=>{
  assert.equal(bookingStatus(false,[2]),"PENDING");
  assert.equal(bookingStatus(true,[2,null]),"PENDING");
  assert.equal(bookingStatus(true,[2,1]),"CONFIRMED");
});
test("guest access is scoped to one booking, signed and expires",()=>{
  process.env.BOOKING_ACCESS_SECRET="test-secret-only-for-this-process-never-use-in-production";
  const id="SNR-2026-000001", now=Date.now();
  const token=issueAccess(id,now);
  assert.equal(validAccess(id,undefined,now),false);
  assert.equal(validAccess(id,token,now),true);
  assert.equal(validAccess("SNR-2026-000002",token,now),false);
  assert.equal(validAccess(id,token,now+accessAge*1000),false);
});
const example:MessageBooking={id:"SNR-2026-000001",name:"Guest <script>",phone:"9876543210",email:"guest@example.test",checkIn:new Date("2026-11-24"),checkOut:new Date("2026-11-26"),createdAt:new Date("2026-11-23T12:00:00Z"),nights:2,adults:4,children:0,requests:"Early\ncheck-in",payment:"UNPAID",subtotal:BigInt(1199600),fee:BigInt(0),total:BigInt(1199600),items:[{roomName:"Executive",quantity:2,price:299900,lineTotal:BigInt(1199600)}]};
test("emails escape guest values and distinguish pending requests from confirmations",()=>{
  const confirmed=emailContent(example,true);
  assert.equal(confirmed.subject,"Booking Confirmed | SNR Aurora Hotel | SNR-2026-000001");
  assert.match(confirmed.html,/Guest &lt;script&gt;/);
  assert.doesNotMatch(confirmed.html,/<script>/);
  assert.match(confirmed.text,/₹11,996/);
  const pending=emailContent(example,false);
  assert.match(pending.subject,/Booking Request Received/);
  assert.match(pending.text,/Booking status: PENDING/);
});
test("WhatsApp maps rooms, dates, special requests and IST to approved body positions",()=>{
  const payload=whatsappContent(example,{recipient:"919999999999",name:"hotel_booking",language:"en"});
  const texts=payload.template.components[0].parameters.map(p=>p.text);
  assert.equal(texts.length,15);
  assert.equal(texts[0],example.id);
  assert.equal(texts[4],"24 Nov 2026");
  assert.match(texts[9],/Executive.*₹2,999/);
  assert.equal(texts[12],"CONFIRMED");
  assert.equal(texts[13],"Early check-in");
  assert.equal(whatsappContent(example,{recipient:"919999999999",name:"hotel_request",language:"en",status:"PENDING"}).template.components[0].parameters[12].text,"PENDING");
  assert.match(texts[14],/17:30 IST/);
});
test("notification retries are bounded and ambiguous WhatsApp sends require review",()=>{
  assert.equal(failureState("EMAIL",1,true,true),"RETRY");
  assert.equal(failureState("EMAIL",5,true,true),"UNKNOWN");
  assert.equal(failureState("WHATSAPP",1,true,true),"UNKNOWN");
  assert.equal(failureState("WHATSAPP",1,true,false),"RETRY");
  assert.equal(failureState("EMAIL",1,false,false),"FAILED");
});


test("email and billing WhatsApp templates use the stored coupon snapshot",()=>{
  const discounted={...example,couponCode:"TESTFIXED",discount:BigInt(50000),fee:BigInt(25000),total:BigInt(1174600)};
  for(const confirmed of [false,true]){
    const {html,text}=emailContent(discounted,confirmed);
    assert.match(html,/TESTFIXED/);
    assert.match(text,/Original room subtotal: ₹11,996/);
    assert.match(text,/Coupon discount: -₹500/);
    assert.match(text,/Taxes \/ fees: ₹250/);
    assert.match(text,/Final payable amount: ₹11,746/);
  }
  const template=whatsappContent(discounted,{recipient:"919999999999",name:"billing_test",language:"en",billing:true});
  const values=template.template.components[0].parameters.map(parameter=>parameter.text);
  assert.equal(values[10],"₹11,746");
  assert.deepEqual(values.slice(15),["₹11,996","TESTFIXED","₹500","₹250"]);
});
