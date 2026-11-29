import assert from "node:assert/strict";
import test from "node:test";
import type { Coupon } from "@prisma/client";
import { couponCode } from "../lib/booking-input";
import { couponDiscount } from "../lib/coupons";

const now=new Date("2026-11-29T12:00:00Z");
const coupon:Coupon={
  id:"test",code:"UNIT10",discountType:"PERCENTAGE",discountValue:1000,minSubtotal:BigInt(0),maxDiscount:null,
  startsAt:new Date("2026-11-29T00:00:00Z"),expiresAt:new Date("2026-11-30T00:00:00Z"),
  active:true,usageLimit:null,usedCount:0,createdAt:now,updatedAt:now,
};

test("normalizes codes and computes exact paise for both discount types",()=>{
  assert.equal(couponCode.parse(" unit10 "),"UNIT10");
  assert.equal(couponDiscount(coupon,249905,now),24991);
  assert.equal(couponDiscount({...coupon,discountType:"FIXED",discountValue:50000},249900,now),50000);
  assert.equal(couponDiscount({...coupon,discountType:"FIXED",discountValue:500000},249900,now),249900);
  assert.equal(couponDiscount({...coupon,maxDiscount:BigInt(10000)},249900,now),10000);
});
test("rejects invalid, inactive, future, expired, exhausted and ineligible coupons",()=>{
  assert.throws(()=>couponDiscount(null,10000,now),/invalid/);
  assert.throws(()=>couponDiscount({...coupon,active:false},10000,now),/inactive/);
  assert.throws(()=>couponDiscount(coupon,10000,new Date("2026-11-28")),/not valid yet/);
  assert.throws(()=>couponDiscount(coupon,10000,coupon.expiresAt),/expired/);
  assert.throws(()=>couponDiscount({...coupon,minSubtotal:BigInt(10001)},10000,now),/minimum/);
  assert.throws(()=>couponDiscount({...coupon,usageLimit:1,usedCount:1},10000,now),/usage limit/);
  assert.throws(()=>couponDiscount({...coupon,discountValue:10001},10000,now),/invalid discount terms/);
});
