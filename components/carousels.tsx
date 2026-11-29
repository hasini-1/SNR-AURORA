"use client";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Maximize2, Pause, Play, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";
import { hotelPhotos, type Photo } from "@/lib/catalog";
import { HotelPhoto } from "./photo";

const touchOrigins=new WeakMap<HTMLDivElement,{x:number;y:number}>();

function useSlides(root:HTMLDivElement|null,count:number,delay:number,stopped=false) {
  const [index,setIndex]=useState(0);
  const [visible,setVisible]=useState(false);
  const [paused,setPaused]=useState(false);
  const [hover,setHover]=useState(false);
  const [focus,setFocus]=useState(false);
  const [motion,setMotion]=useState(false);
  const [tabVisible,setTabVisible]=useState(false);
  useEffect(()=>{
    const el=root;
    if(!el) return;
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting&&entry.intersectionRatio>=.15),{threshold:.15});
    observer.observe(el);
    const preference=window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync=()=>{setMotion(preference.matches);setTabVisible(!document.hidden);};
    sync();
    preference.addEventListener("change",sync);
    document.addEventListener("visibilitychange",sync);
    return ()=>{observer.disconnect();preference.removeEventListener("change",sync);document.removeEventListener("visibilitychange",sync);};
  },[root]);
  useEffect(()=>{
    if(count<2||!visible||!tabVisible||motion||paused||hover||focus||stopped) return;
    const timer=window.setTimeout(()=>setIndex(i=>(i+1)%count),delay);
    return ()=>window.clearTimeout(timer);
  },[count,delay,visible,tabVisible,motion,paused,hover,focus,stopped,index]);
  const move=(delta:number)=>setIndex(i=>(i+delta+count)%count);
  return {index,setIndex,move,paused,motion,setPaused,handlers:{
    onMouseEnter:()=>setHover(true),onMouseLeave:()=>setHover(false),
    onFocus:()=>setFocus(true),onBlur:(e:React.FocusEvent<HTMLDivElement>)=>{if(!e.currentTarget.contains(e.relatedTarget))setFocus(false);},
    onTouchStart:(e:TouchEvent<HTMLDivElement>)=>{const p=e.touches[0];touchOrigins.set(e.currentTarget,{x:p.clientX,y:p.clientY});},
    onTouchCancel:(e:TouchEvent<HTMLDivElement>)=>{touchOrigins.delete(e.currentTarget);},
    onTouchEnd:(e:TouchEvent<HTMLDivElement>)=>{const start=touchOrigins.get(e.currentTarget);touchOrigins.delete(e.currentTarget);if(!start)return;const p=e.changedTouches[0];const dx=p.clientX-start.x;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(p.clientY-start.y))move(dx<0?1:-1);},
  }};
}
type Slides=ReturnType<typeof useSlides>;
function Dots({photos,slides,play=false}:{photos:Photo[];slides:Slides;play?:boolean}) {
  return <>{photos.map((photo,i)=><button key={photo.src} type="button" className="dot" aria-pressed={slides.index===i} aria-label={photo.alt} onClick={()=>slides.setIndex(i)}/>)}{play&&!slides.motion&&<button type="button" className="play" aria-label={slides.paused?"Play slideshow":"Pause slideshow"} onClick={()=>slides.setPaused(!slides.paused)}>{slides.paused?<Play size={15}/>:<Pause size={15}/>}</button>}</>;
}
const exterior=hotelPhotos.slice(0,2);
export function Hero() {
  const [root,attach]=useState<HTMLDivElement|null>(null);
  const slides=useSlides(root,exterior.length,5000);
  return <div ref={attach} className="hero" role="region" aria-label="Hotel exterior slideshow" {...slides.handlers}>
    {exterior.map((photo,i)=><div key={photo.src} className={"hero-slide"+(slides.index===i?" current":"")} aria-hidden={slides.index!==i}><HotelPhoto photo={photo} eager={i===0}/></div>)}
    <div className="hero-gradient"/>
    <div className="hero-copy"><p className="eyebrow">SNR AURORA HOTEL</p><h1>Experience Comfort<br/> &amp; Elegance in Guntur</h1><div className="actions"><Link className="button button-light" href="/rooms">Explore Rooms</Link><Link className="button button-gold" href="/booking">Book Your Stay</Link></div></div>
    <div className="hero-control"><Dots photos={exterior} slides={slides} play/></div>
  </div>;
}
export function CardPhotos({photos,name}:{photos:Photo[];name:string}) {
  const [root,attach]=useState<HTMLDivElement|null>(null);
  const slides=useSlides(root,photos.length,4500);
  return <div ref={attach} className="picture card-photo" role="group" aria-label={name+" room photos"} onMouseEnter={slides.handlers.onMouseEnter} onMouseLeave={slides.handlers.onMouseLeave}>
    {photos.map((photo,i)=><div className={"photo-slide"+(i===slides.index?" current":"")} key={photo.src} aria-hidden={i!==slides.index}><HotelPhoto photo={photo} sizes="(max-width: 650px) 90vw,(max-width: 900px) 45vw,380px"/></div>)}
  </div>;
}
export function Rail({children}:{children:ReactNode}) {
  const scroll=useRef<HTMLDivElement>(null);
  const move=(dir:number)=>{const el=scroll.current;if(el) el.scrollBy({left:dir*el.clientWidth*.8,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});};
  return <div><div className="rail-controls"><button className="icon" aria-label="Scroll featured rooms left" onClick={()=>move(-1)}><ChevronLeft/></button><button className="icon" aria-label="Scroll featured rooms right" onClick={()=>move(1)}><ChevronRight/></button></div><div ref={scroll} className="rail" tabIndex={0} role="region" aria-label="Featured rooms">{children}</div></div>;
}
export function PhotoGallery({photos,grid=false}:{photos:Photo[];grid?:boolean}) {
  const [preview,setPreview]=useState(false);
  const [root,attach]=useState<HTMLDivElement|null>(null);
  const slides=useSlides(root,photos.length,4500,preview||grid);
  const dialog=useRef<HTMLDialogElement>(null);
  const show=(i:number)=>{slides.setIndex(i);setPreview(true);dialog.current?.showModal();};
  return <>
    {grid?<div className="gallery-grid">{photos.map((photo,i)=><button key={photo.src} className="picture" aria-label={"View "+photo.alt} onClick={()=>show(i)}><HotelPhoto photo={photo} sizes="(max-width: 650px) 100vw, 33vw"/></button>)}</div>:
      <div ref={attach} className="detail-slideshow" role="region" aria-label="Room photo slideshow" {...slides.handlers}>
        <div className="room-photo picture">{photos.map((photo,i)=><div key={photo.src} className={"photo-slide"+(slides.index===i?" current":"")} aria-hidden={slides.index!==i}><HotelPhoto photo={photo} eager={i===0} contain/></div>)}<button className="icon expand" aria-label="Open full-screen photo" onClick={()=>show(slides.index)}><Maximize2/></button></div>
        <div className="room-dots"><Dots photos={photos} slides={slides} play/></div>
      </div>}
    <dialog ref={dialog} aria-label="Full-screen photograph" onClose={()=>setPreview(false)} onKeyDown={event=>{if(event.key==="ArrowLeft")slides.move(-1);if(event.key==="ArrowRight")slides.move(1);}}><button className="icon close-preview" aria-label="Close image preview" onClick={()=>dialog.current?.close()}><X/></button><div className="dialog-photo picture" onTouchStart={slides.handlers.onTouchStart} onTouchCancel={slides.handlers.onTouchCancel} onTouchEnd={slides.handlers.onTouchEnd}>{preview&&<HotelPhoto photo={photos[slides.index]} contain/>}</div><div className="dialog-dots"><Dots photos={photos} slides={slides}/></div><p aria-live="polite">{photos[slides.index].alt} · {slides.index+1} of {photos.length}</p></dialog>
  </>;
}
