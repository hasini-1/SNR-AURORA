BEGIN;
CREATE TYPE "CouponDiscountType" AS ENUM ('PERCENTAGE', 'FIXED');
CREATE TABLE "Coupon" (
    "id" TEXT PRIMARY KEY,
    "code" TEXT NOT NULL UNIQUE,
    "discountType" "CouponDiscountType" NOT NULL,
    "discountValue" INTEGER NOT NULL,
    "minSubtotal" BIGINT NOT NULL DEFAULT 0,
    "maxDiscount" BIGINT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usageLimit" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Coupon_valid_terms" CHECK (
      "code" ~ '^[A-Z0-9][A-Z0-9_-]{1,31}$' AND "discountValue" > 0
      AND ("discountType" <> 'PERCENTAGE' OR "discountValue" <= 10000)
      AND "minSubtotal" >= 0 AND ("maxDiscount" IS NULL OR "maxDiscount" > 0)
      AND "startsAt" < "expiresAt" AND "usedCount" >= 0
      AND ("usageLimit" IS NULL OR ("usageLimit" > 0 AND "usedCount" <= "usageLimit"))
    )
);
ALTER TABLE "Booking" ADD COLUMN "couponId" TEXT, ADD COLUMN "couponCode" TEXT, ADD COLUMN "discount" BIGINT NOT NULL DEFAULT 0;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "Coupon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Booking_couponId_idx" ON "Booking"("couponId");
ALTER TABLE "Booking" DROP CONSTRAINT "Booking_stay_and_amounts";
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_stay_and_amounts" CHECK (
  "checkIn" < "checkOut" AND "nights" = "checkOut" - "checkIn" AND "adults" >= 1 AND "children" >= 0
  AND "subtotal" >= 0 AND "fee" >= 0 AND "discount" >= 0 AND "discount" <= "subtotal"
  AND "total" = "subtotal" - "discount" + "fee"
  AND (("couponId" IS NULL AND "couponCode" IS NULL AND "discount" = 0)
    OR ("couponId" IS NOT NULL AND "couponCode" IS NOT NULL AND "discount" > 0))
);
COMMIT;
