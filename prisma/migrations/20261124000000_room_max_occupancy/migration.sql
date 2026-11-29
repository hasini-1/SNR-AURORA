ALTER TABLE "RoomType" ADD COLUMN "maxOccupancy" INTEGER;
ALTER TABLE "RoomType" ADD CONSTRAINT "RoomType_positive_occupancy" CHECK ("maxOccupancy" IS NULL OR "maxOccupancy" > 0);
