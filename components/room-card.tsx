import Link from "next/link";
import { money, type Room } from "@/lib/catalog";
import { CardPhotos } from "./carousels";
export function RoomCard({room}:{room:Room}) {
  return <article className="room-card"><CardPhotos photos={room.photos} name={room.name}/><div className="room-card-copy"><h3>{room.name}</h3><p><strong>{money(room.price)}</strong> <span>/ night</span></p><div className="actions"><Link className="button button-outline" href={"/rooms/"+room.slug} aria-label={"View details for "+room.name}>View Details</Link><Link className="button" href={"/booking?room="+room.slug} aria-label={"Book "+room.name}>Book Now</Link></div></div></article>;
}
