"use client";
import Image from "next/image";
import { useState } from "react";
import type { Photo } from "@/lib/catalog";
export function HotelPhoto({photo, sizes="100vw", eager=false, contain=false}: {photo:Photo; sizes?:string; eager?:boolean; contain?:boolean}) {
  const [missing,setMissing]=useState("");
  return missing===photo.src ? <div className="photo-placeholder" role="img" aria-label={photo.alt+" unavailable"}>Photo unavailable</div> :
    <Image src={photo.src} alt={photo.alt} fill sizes={sizes} loading={eager?"eager":"lazy"} fetchPriority={eager?"high":"auto"} onError={()=>setMissing(photo.src)} className={contain?"object-contain":"object-cover"} />;
}
