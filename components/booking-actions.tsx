"use client";
import { Download, Printer } from "lucide-react";
import { useState } from "react";
function lines(context:CanvasRenderingContext2D,text:string,maxWidth:number) {
  const result:string[]=[];
  let line="";
  for(const character of text){
    if(line&&context.measureText(line+character).width>maxWidth){result.push(line.trim());line="";}
    line+=character;
  }
  if(line) result.push(line.trim());
  return result;
}
export function BookingActions({title,id,rows}:{title:string;id:string;rows:string[][]}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  async function download(){
    setBusy(true);setError(false);
    try {
      const {jsPDF}=await import("jspdf");
      const doc=new jsPDF({unit:"pt",format:"a4"});
      const canvas=document.createElement("canvas");
      canvas.width=1120;canvas.height=1584;
      const ctx=canvas.getContext("2d");
      if(!ctx) throw new Error("Canvas unavailable");
      ctx.fillStyle="#ffffff";ctx.fillRect(0,0,1120,1584);
      ctx.fillStyle="#204a49";ctx.fillRect(0,0,1120,220);
      ctx.fillStyle="#d6a15e";ctx.fillRect(0,220,1120,7);
      ctx.fillStyle="#ffffff";ctx.font="32px Georgia";ctx.fillText("SNR Aurora Hotel · Guntur",64,84);
      ctx.font="56px Georgia";ctx.fillText(title,64,166,992);
      let y=280;
      for(const [label,value] of rows){
        ctx.fillStyle="#285b5a";ctx.font="bold 24px Arial";ctx.fillText(label,64,y);
        ctx.fillStyle="#202c2b";ctx.font="26px Arial";
        for(const line of lines(ctx,value,690)){ctx.fillText(line,355,y);y+=32;}
        ctx.fillStyle="#dde4e1";ctx.fillRect(64,y-17,992,1);
        y+=23;
      }
      doc.addImage(canvas.toDataURL("image/png"),"PNG",0,0,595.28,841.89);
      doc.save(id+".pdf");
    }catch{setError(true);}
    finally{setBusy(false);}
  }
  return <><button className="button button-outline" onClick={()=>window.print()}><Printer size={16}/>Print Booking Summary</button><button className="button" disabled={busy} onClick={download}><Download size={16}/>{busy?"Generating PDF…":"Download Booking Summary as PDF"}</button>{error&&<p className="error" role="alert">Could not create the PDF. Try again or print the summary.</p>}</>;
}
