import Link from "next/link";
import { MapPin } from "lucide-react";
import { Hero, Rail } from "@/components/carousels";
import { HotelPhoto } from "@/components/photo";
import { RoomCard } from "@/components/room-card";
import { hotelPhotos, rooms } from "@/lib/catalog";
import { contact } from "@/lib/contact";

export default function Home() {
  return <><Hero/>
    <section id="about" className="wrap section welcome"><div className="welcome-photos"><div className="picture"><HotelPhoto photo={hotelPhotos[2]} sizes="(max-width: 750px) 82vw,520px"/></div><div className="picture"><HotelPhoto photo={hotelPhotos[3]} sizes="(max-width: 750px) 40vw,250px"/></div></div><div><p className="eyebrow">Your stay in Guntur</p><h2>Welcome to<br/> SNR Aurora Hotel</h2><p className="lead">Experience a comfortable and relaxing stay at SNR Aurora Hotel in Guntur. Explore our thoughtfully presented accommodation options and choose the room that suits your visit.</p><Link className="text-link" href="/gallery">Explore the Gallery</Link></div></section>
    <section className="soft" id="rooms"><div className="wrap section"><div className="section-heading"><div><p className="eyebrow">Accommodation</p><h2>Rooms &amp; Suites</h2></div><Link className="text-link" href="/rooms">View all rooms</Link></div><Rail>{rooms.map(room=><RoomCard key={room.slug} room={room}/>)}</Rail></div></section>
    <section className="wrap section location" id="location"><div><MapPin className="gold" size={30}/><h2>Find Us</h2><p className="lead">SNR Aurora Hotel<br/>Guntur, Andhra Pradesh, India</p><div className="actions"><a className="button" href={contact.place??contact.search} target="_blank" rel="noreferrer">{contact.place?"Get Directions":"Search Hotel Location"}</a><a className="text-link" href={contact.place??contact.search} target="_blank" rel="noreferrer">Open in Google Maps</a></div>{!contact.place&&<p className="muted">Google Maps location search</p>}</div><iframe title="Google Maps search for SNR Aurora Hotel in Guntur" src={contact.embed} loading="lazy" referrerPolicy="no-referrer"/></section>
  </>;
}
