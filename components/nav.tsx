"use client";
import Link from "next/link";
import { Building2, Menu, X } from "lucide-react";
import { useState } from "react";
export const links = [["Home","/"],["Rooms & Suites","/rooms"],["Gallery","/gallery"],["About Us","/#about"],["Location","/#location"],["Contact","/#contact"]];
export function Brand() { return <Link className="brand" href="/" aria-label="SNR Aurora Hotel home"><Building2 aria-hidden="true" size={30}/><span>SNR AURORA<small>H O T E L</small></span></Link>; }
export function Navigation() {
  const [open,setOpen]=useState(false);
  return <div className="wrap navigation"><Brand/><button className="menu" aria-label={open?"Close menu":"Open menu"} aria-controls="navigation-links" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
    <nav id="navigation-links" aria-label="Main navigation" className={open?"nav-links open":"nav-links"}>{links.map(([label,href])=><Link key={href} href={href} onClick={()=>setOpen(false)}>{label}</Link>)}<Link className="button" href="/booking" onClick={()=>setOpen(false)}>Book Now</Link></nav>
  </div>;
}
