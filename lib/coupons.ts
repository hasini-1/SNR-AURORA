import type { Coupon, Prisma } from "@prisma/client";

export class CouponError extends Error {}

export function couponDiscount(coupon:Coupon|null,subtotal:number,now=new Date()){
  if(!coupon) throw new CouponError("This coupon code is invalid.");
  if(!coupon.active) throw new CouponError("This coupon is inactive.");
  if(now<coupon.startsAt) throw new CouponError("This coupon is not valid yet.");
  if(now>=coupon.expiresAt) throw new CouponError("This coupon has expired.");
  if(BigInt(subtotal)<coupon.minSubtotal) throw new CouponError("The room subtotal is below this coupon's minimum booking amount.");
  if(coupon.usageLimit!==null&&coupon.usedCount>=coupon.usageLimit) throw new CouponError("This coupon has reached its usage limit.");
  const {discountType,discountValue,maxDiscount}=coupon;
  if(!Number.isInteger(discountValue)||discountValue<=0||maxDiscount!==null&&maxDiscount<=BigInt(0)) throw new CouponError("This coupon has invalid discount terms.");
  let discount:bigint;
  switch(discountType){
    case "PERCENTAGE":
      if(discountValue>10_000) throw new CouponError("This coupon has invalid discount terms.");
      discount=(BigInt(subtotal)*BigInt(discountValue)+BigInt(5000))/BigInt(10000);
      break;
    case "FIXED":
      discount=BigInt(discountValue);
      break;
    default: throw new CouponError("This coupon has invalid discount terms.");
  }
  if(maxDiscount!==null&&discount>maxDiscount) discount=maxDiscount;
  if(discount>BigInt(subtotal)) discount=BigInt(subtotal);
  if(discount<=BigInt(0)) throw new CouponError("This coupon does not provide a discount for this booking.");
  return Number(discount);
}

export async function reserveCoupon(tx:Prisma.TransactionClient,code:string,subtotal:number){
  // Lock the coupon row before reading its terms, including concurrent staff edits.
  const [locked]=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "Coupon" WHERE code=${code} FOR UPDATE`;
  const coupon=locked?await tx.coupon.findUnique({where:{id:locked.id}}):null;
  const discount=couponDiscount(coupon,subtotal);
  const applied=coupon!;
  await tx.coupon.update({where:{id:applied.id},data:{usedCount:{increment:1}}});
  return {couponId:applied.id,couponCode:applied.code,discount};
}
