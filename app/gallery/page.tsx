import { PhotoGallery } from "@/components/carousels";
import { hotelPhotos, rooms } from "@/lib/catalog";
export const metadata={title:"Gallery"};
export default function Gallery(){return <section className="wrap section"><p className="eyebrow">SNR Aurora Hotel</p><h1>Photo Gallery</h1><h2 className="gallery-title">The Hotel</h2><PhotoGallery photos={hotelPhotos} grid/>{rooms.map(room=><section key={room.slug}><h2 className="gallery-title">{room.name}</h2><PhotoGallery photos={room.photos} grid/></section>)}</section>;}
