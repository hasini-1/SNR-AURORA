import { RoomCard } from "@/components/room-card";
import { rooms } from "@/lib/catalog";
export const metadata={title:"Rooms & Suites"};
export default function RoomsPage(){return <section className="wrap section"><p className="eyebrow">Accommodation</p><h1>Rooms &amp; Suites</h1><div className="room-grid">{rooms.map(room=><RoomCard key={room.slug} room={room}/>)}</div></section>;}
