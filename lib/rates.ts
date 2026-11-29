import { rooms } from "./catalog";
import { db } from "./db";

export function bookingPolicy() {
  const fee=process.env.BOOKING_FEE_BPS?.trim()??"";
  const flat=process.env.BOOKING_FLAT_FEE_PAISE?.trim()??"";
  return {flatFee:/^\d{1,9}$/.test(flat)?Number(flat):0,autoConfirm:process.env.BOOKING_AUTO_CONFIRM==="true",feeBps:/^\d{1,5}$/.test(fee)&&Number(fee)<=10_000?Number(fee):0};
}
export async function getRates() {
  const fallback=rooms.map(({slug,name,price})=>({slug,name,price,inventoryKnown:false}));
  if(!process.env.DATABASE_URL) {
    console.warn("Booking disabled: DATABASE_URL is missing.");
    return {rates:fallback,ready:false};
  }
  try {
    const rows=await db.roomType.findMany({select:{slug:true,name:true,basePrice:true,active:true,inventory:true}});
    if(!rows.length) {
      console.warn("Booking disabled: room catalog has not been seeded.");
      return {rates:fallback,ready:false};
    }
    const rates=rooms.flatMap(room=>{
      const row=rows.find(item=>item.slug===room.slug&&item.active);
      return row?[{slug:room.slug,name:row.name,price:row.basePrice,inventoryKnown:row.inventory!==null}]:[];
    });
    const ready=(process.env.BOOKING_ACCESS_SECRET?.length??0)>=32;
    if(!ready) console.warn("Booking disabled: BOOKING_ACCESS_SECRET must contain at least 32 characters.");
    return {rates,ready};
  }catch(error){
    const code=typeof error==="object"&&error!==null?("code" in error?error.code:"errorCode" in error?error.errorCode:undefined):undefined;
    console.error("Booking disabled: room catalog database query failed.",code??"Unknown database error");
    return {rates:fallback,ready:false};
  }
}
