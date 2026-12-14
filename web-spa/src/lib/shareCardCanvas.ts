/** Render locally at social-friendly 4:5 resolution. No external assets or uploads. */
export function createShareCanvas(theme:"blue"|"news"){
 const canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1350;
 const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas unavailable");
 const grad=ctx.createLinearGradient(0,0,1080,1350);
 grad.addColorStop(0,theme==="blue"?"#101c3b":"#3b1421");grad.addColorStop(1,theme==="blue"?"#253f70":"#171a31");
 ctx.fillStyle=grad;ctx.fillRect(0,0,1080,1350);
 ctx.strokeStyle="#ffffff26";ctx.lineWidth=2;ctx.strokeRect(42,42,996,1266);
 ctx.fillStyle="#fff";ctx.font="800 62px system-ui, sans-serif";ctx.fillText("Koolo.",70,125);
 ctx.fillStyle=theme==="blue"?"#93c5fd":"#ffba79";ctx.fillRect(70,144,118,7);
 ctx.fillStyle="#ffffff";ctx.font="600 34px system-ui, sans-serif";ctx.fillText("koolo.app",70,1260);
 return {canvas,ctx};
}
/** Greedy, measured lines, with an ellipsis if the card cannot contain all text. */
export function drawWrappedText(ctx:CanvasRenderingContext2D,text:string,x:number,y:number,width:number,lineHeight:number,maxLines:number){
 const chars=Array.from(text.replace(/\s+/g," ").trim()).slice(0,2400);
 const lines:string[]=[];let line="";
 for(const char of chars){
  if(line&&ctx.measureText(line+char).width>width){lines.push(line.trim());line=char.trimStart()}
  else line+=char;
 }
 if(line)lines.push(line.trim());
 const visible=lines.slice(0,maxLines);
 if(lines.length>maxLines&&visible.length){
  let last=visible[visible.length-1];while(last&&ctx.measureText(last+"…").width>width)last=Array.from(last).slice(0,-1).join("");
  visible[visible.length-1]=last+"…";
 }
 visible.forEach((value,i)=>ctx.fillText(value,x,y+i*lineHeight,width));
 return visible.length;
}
