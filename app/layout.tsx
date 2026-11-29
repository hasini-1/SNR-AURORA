import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { Brand, Navigation } from "@/components/nav";
import { contact } from "@/lib/contact";
import "./globals.css";

export const metadata: Metadata = {
  title: { default:"SNR Aurora Hotel | Guntur", template:"%s | SNR Aurora Hotel" },
  description:"Explore rooms and book your stay at SNR Aurora Hotel in Guntur, Andhra Pradesh.",
  icons:{icon:"/aurora.svg"},
};
export default function RootLayout({ children }: {children:React.ReactNode}) {
  const contacts = <>{contact.phone && <a href={"tel:"+contact.phone}><Phone size={14}/>{contact.phone}</a>}{contact.email && <a href={"mailto:"+contact.email}><Mail size={14}/>{contact.email}</a>}</>;
  return <html lang="en-IN"><body><a className="skip" href="#main">Skip to content</a>
    <header><div className="top"><div className="wrap top-inner">{contacts}<span><MapPin size={15}/>Guntur, Andhra Pradesh</span></div></div><Navigation/></header>
    <main id="main">{children}</main>
    <footer id="contact"><div className="wrap footer-grid"><div><Brand/><p>Guntur, Andhra Pradesh, India</p></div><nav aria-label="Footer navigation"><Link href="/rooms">Rooms & Suites</Link><Link href="/gallery">Gallery</Link><Link href="/booking">Book Your Stay</Link></nav><div className="footer-contacts"><h2>Contact</h2>{contacts}<a href={contact.place??contact.search} target="_blank" rel="noreferrer">{contact.place?"Get Directions":"Search hotel on Google Maps"}</a></div></div><div className="wrap copyright">© SNR Aurora Hotel</div></footer>
  </body></html>;
}
