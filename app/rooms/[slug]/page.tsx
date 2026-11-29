import Link from "next/link";
import { notFound } from "next/navigation";
import { PhotoGallery } from "@/components/carousels";
import { money, rooms } from "@/lib/catalog";
export function generateStaticParams(){return rooms.map(({slug})=>({slug}));}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}){const {slug}=await params;return {title:rooms.find(room=>room.slug===slug)?.name??"Room"};}
export default async function RoomPage({params}:{params:Promise<{slug:string}>}){
  const {slug}=await params;
  const room=rooms.find(item=>item.slug===slug);
  if(!room) notFound();
  return <section className="wrap section"><Link href="/rooms" className="text-link">All rooms</Link><div className="detail-grid"><div><PhotoGallery photos={room.photos}/></div><div className="panel detail-copy"><p className="eyebrow">Rooms &amp; Suites</p><h1>{room.name}</h1><p className="night-rate">{money(room.price)} <small>/ night</small></p><p className="lead">{room.description}</p>{room.amenities.length>0&&<><h2>Features shown in photos</h2><ul>{room.amenities.map(amenity=><li key={amenity}>{amenity}</li>)}</ul></>}<Link className="button" href={"/booking?room="+room.slug}>Book Now</Link></div></div></section>;
}
