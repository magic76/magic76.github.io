export type Region={left:number;top:number;right:number;bottom:number};
export function regionBetween(a:{x:number;y:number},b:{x:number;y:number}):Region{
 return {left:Math.min(a.x,b.x),top:Math.min(a.y,b.y),right:Math.max(a.x,b.x),bottom:Math.max(a.y,b.y)};
}
export function intersectRegion(a:Region,b:Region):Region|null{
 const r={left:Math.max(a.left,b.left),top:Math.max(a.top,b.top),right:Math.min(a.right,b.right),bottom:Math.min(a.bottom,b.bottom)};
 return r.right>r.left&&r.bottom>r.top?r:null;
}
export function visibleStudyRegion(root:HTMLElement):Region|null{
 const top=document.querySelector(".app-header")?.getBoundingClientRect().bottom??0;
 const dock=document.querySelector(".crew-mobile-dock");
 const bottom=dock?.getClientRects().length?dock.getBoundingClientRect().top:window.innerHeight;
 return intersectRegion(root.getBoundingClientRect(),{left:0,top:Math.max(0,top),right:window.innerWidth,bottom:Math.min(window.innerHeight,bottom)});
}
const EXCLUDED='input,textarea,select,script,style,svg,video,canvas,[contenteditable],[hidden],[inert],[aria-hidden="true"],[data-study-region-ui],.crew-writing-practice';
function visibleText(element:HTMLElement,root:HTMLElement){
 if(element.closest(EXCLUDED))return false;
 for(let current:HTMLElement|null=element;current;current=current.parentElement){
  const style=getComputedStyle(current);
  if(style.display==="none"||style.visibility==="hidden"||style.visibility==="collapse"||style.opacity==="0")return false;
  if(current===root)break;
 }
 return true;
}
/** Read only actual rendered text in the requested public material rectangle. No HTML or form values. */
export function selectedStudyText(root:HTMLElement,requested:Region){
 const allowed=visibleStudyRegion(root),region=allowed&&intersectRegion(allowed,requested);
 if(!region)return "";
 const range=document.createRange(),walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 const pieces:string[]=[];
 let length=0;
 for(let node=walker.nextNode();node;node=walker.nextNode()){
  const value=node.nodeValue||"",parent=node.parentElement;
  if(!value.trim()||!parent||!visibleText(parent,root))continue;
  range.selectNodeContents(node);
  const rects=Array.from(range.getClientRects());
  if(!rects.some(r=>intersectRegion(r,region)))continue;
  let chosen="";
  if(rects.every(r=>r.left>=region.left&&r.right<=region.right&&r.top>=region.top&&r.bottom<=region.bottom))chosen=value;
  else{
   let offset=0;
   for(const char of value){
    range.setStart(node,offset);offset+=char.length;range.setEnd(node,offset);
    if(Array.from(range.getClientRects()).some(r=>intersectRegion(r,region)))chosen+=char;
   }
  }
  chosen=chosen.trim();
  if(chosen){pieces.push(chosen);length+=chosen.length+1;if(length>1400)throw Error("selection-too-large")}
 }
 return pieces.join("\n");
}
/** Produce a local, readable text image, not a pixel-perfect screen capture. */
export async function studyTextImage(text:string):Promise<File>{
 const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
 if(!ctx)throw Error("canvas-unavailable");
 const width=1000,padding=42,font="30px sans-serif",lineHeight=44,lines:string[]=[];
 ctx.font=font;
 for(const paragraph of text.split("\n")){
  let line="";
  for(const char of paragraph){
   if(line&&ctx.measureText(line+char).width>width-2*padding){lines.push(line);line=""}
   line+=char;
  }
  if(line)lines.push(line);
 }
 const height=padding*2+lines.length*lineHeight;
 if(height>1600||!lines.length)throw Error("selection-too-large");
 canvas.width=width;canvas.height=height;
 ctx.fillStyle="#ffffff";ctx.fillRect(0,0,width,height);ctx.font=font;ctx.fillStyle="#20243a";ctx.textBaseline="top";
 lines.forEach((line,i)=>ctx.fillText(line,padding,padding+i*lineHeight));
 const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/png"));
 if(!blob)throw Error("capture-failed");
 return new File([blob],"study-selection.png",{type:"image/png"});
}
