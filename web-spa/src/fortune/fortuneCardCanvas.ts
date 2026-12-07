import type {FortuneCardModel} from "./fortuneCardModel";
import {fortuneCopy,fortuneLocale} from "./fortuneJourneyI18n";
import {fortuneShareLabels,fortuneShareProfile} from "./fortuneShareProfile";
import {fortuneShareBaseCore} from "./identity";

/** A single public archetype card, shared by the reading and identity entry points.
 * Never pass raw chart facts or birth profiles to this Canvas renderer.
 */
type Palette={top:string;bottom:string;accent:string;line:string;panel:string};
const palette:Record<FortuneCardModel["mode"],Palette>={
 bazi:{top:"#172b49",bottom:"#10192e",accent:"#f0d39a",line:"#b18c51",panel:"#20314b"},
 tarot:{top:"#39294e",bottom:"#20182f",accent:"#f1d6ab",line:"#b69b72",panel:"#392c4c"},
 vedic:{top:"#163d45",bottom:"#10272f",accent:"#e4d2a2",line:"#9eb8a3",panel:"#20414a"}
};
// Match the published archetype, never individual chart values or private birth facts.
const elementPalettes:Readonly<Record<string,Palette>>={
 "甲乙":{top:"#24483a",bottom:"#142b24",accent:"#e0d5a0",line:"#a7bd89",panel:"#274438"},
 "丙丁":{top:"#442b35",bottom:"#281b2b",accent:"#f9d197",line:"#c79468",panel:"#432a36"},
 "戊己":{top:"#513c2b",bottom:"#30251e",accent:"#f3d6a4",line:"#c5a16c",panel:"#4a372a"},
 "庚辛":{top:"#343948",bottom:"#20232e",accent:"#f1dbb1",line:"#c1b5a2",panel:"#353948"},
 "壬癸":palette.bazi
};
function cardPalette(model:FortuneCardModel):Palette{
 const stem=model.mode==="bazi"?model.id?.split("-")[1]:null;
 return (stem&&Object.entries(elementPalettes).find(([key])=>key.includes(stem))?.[1])||palette[model.mode];
}
function line(ctx:CanvasRenderingContext2D,x1:number,y1:number,x2:number,y2:number,color:string,width=2){
 ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
}
function fitted(ctx:CanvasRenderingContext2D,value:string,x:number,y:number,maxWidth:number,maxSize:number,minSize=22,weight=700){
 let size=maxSize;
 do{
  ctx.font=weight+" "+size+"px system-ui,sans-serif";
  if(ctx.measureText(value).width<=maxWidth||size===minSize)break;
  size--;
 }while(size>=minSize);
 ctx.fillText(value,x,y,maxWidth);
}
/** Measure the complete phrase before placing it; no fixed row baselines or ellipses. */
function measurePersonal(ctx:CanvasRenderingContext2D,value:string,maxWidth:number,maxSize:number,weight:number){
 ctx.font=weight+" "+maxSize+"px system-ui,sans-serif";
 let lines=[value];
 if(ctx.measureText(value).width>maxWidth){
  const units=value.match(/\P{M}\p{M}*|\p{M}+/gu)||Array.from(value);
  const candidates=units.slice(1).map((_,i)=>i+1).filter(i=>
   /\s/.test(units[i-1])||(/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}|\p{Script=Thai}/u.test(units[i-1])&&!/^[，。！？、；：…」』）】]/.test(units[i])));
  const cuts=candidates.length?candidates:units.slice(1).map((_,i)=>i+1);
  let best=Infinity;
  for(const cut of cuts){
   const pair=[units.slice(0,cut).join("").trim(),units.slice(cut).join("").trim()];
   if(pair.some(t=>!t))continue;
   const width=Math.max(...pair.map(t=>ctx.measureText(t).width));
   if(width<best){best=width;lines=pair}
  }
 }
 const widest=Math.max(...lines.map(t=>ctx.measureText(t).width));
 const size=Math.max(28,Math.min(maxSize,Math.floor(maxSize*maxWidth/Math.max(1,widest))));
 const leading=Math.ceil(size*1.35);
 return {lines,size,leading,weight,height:size+(lines.length-1)*leading};
}
type PersonalField={label:string;value:string;size:number;weight:number;color:string};
function personalFields(ctx:CanvasRenderingContext2D,fields:PersonalField[],paint:Palette){
 const labelX=84,labelWidth=194,valueX=308,valueWidth=688;
 const measured=fields.map(field=>({...field,...measurePersonal(ctx,field.value,valueWidth,field.size,field.weight)}));
 const gap=32,top=912,bottom=1144;
 const height=measured.reduce((sum,field)=>sum+field.height,0)+Math.max(0,measured.length-1)*gap;
 let y=top+Math.max(0,(bottom-top-height)/2);
 ctx.textAlign="left";
 for(const field of measured){
  const baseline=y+field.size;
  ctx.fillStyle=paint.accent;fitted(ctx,field.label,labelX,baseline,labelWidth,28,22,500);
  ctx.fillStyle=field.color;ctx.font=field.weight+" "+field.size+"px system-ui,sans-serif";
  field.lines.forEach((text,i)=>ctx.fillText(text,valueX,baseline+i*field.leading,valueWidth));
  y+=field.height+gap;
 }
}
/** Clip the actual PNG, including artwork and gradients, to the rounded silhouette. */
function cardSilhouette(ctx:CanvasRenderingContext2D){
 ctx.beginPath();ctx.roundRect(24,24,1032,1302,44);
}
function drawFrame(ctx:CanvasRenderingContext2D,paint:Palette){
 ctx.beginPath();ctx.roundRect(28,28,1024,1294,40);
 ctx.strokeStyle=paint.line;ctx.lineWidth=3;ctx.stroke();
}
function photo(ctx:CanvasRenderingContext2D,model:FortuneCardModel,art:HTMLImageElement|null|undefined,paint:Palette){
 const x=40,y=84,w=1000,h=562;
 ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,20);ctx.clip();
 const glow=ctx.createRadialGradient(540,365,30,540,365,520);
 glow.addColorStop(0,paint.panel);glow.addColorStop(1,paint.bottom);
 ctx.fillStyle=glow;ctx.fillRect(x,y,w,h);
 if(art?.complete&&art.naturalWidth>0&&art.naturalHeight>0){
  // Preserve the complete approved character artwork, including non-landscape assets.
  const scale=Math.min(w/art.naturalWidth,h/art.naturalHeight);
  const sw=art.naturalWidth*scale,sh=art.naturalHeight*scale;
  ctx.drawImage(art,x+(w-sw)/2,y+(h-sh)/2,sw,sh);
 }else{
  ctx.fillStyle=paint.accent;ctx.font="700 150px system-ui,sans-serif";
  ctx.textAlign="center";ctx.fillText(model.symbol,540,410);ctx.textAlign="left";
 }
 ctx.restore();
}
/** generatedAt remains positional for existing consumers; timeless cards print no date. */
export function renderCollectibleCard(model:FortuneCardModel,art?:HTMLImageElement|null,_generatedAt:Date=new Date(),locale="zh-TW"):HTMLCanvasElement{
 const canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1350;
 const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas unavailable");
 const paint=cardPalette(model);
 const invite=fortuneCopy(locale);
 const bg=ctx.createLinearGradient(0,0,1080,1350);
 bg.addColorStop(0,paint.top);bg.addColorStop(1,paint.bottom);
 ctx.save();cardSilhouette(ctx);ctx.clip();
 ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1350);
 ctx.fillStyle=paint.accent;ctx.textAlign="center";
 fitted(ctx,"Koolo FORTUNE",540,65,900,28,24,600);
 photo(ctx,model,art,paint);
 ctx.textAlign="center";ctx.fillStyle=paint.accent;
 fitted(ctx,"✦  "+model.modeLabel+"  ✦",540,683,900,26,22,500);
 fitted(ctx,model.title,540,752,936,78,42,700);
 const labels=fortuneShareLabels(locale);
 const profile=fortuneShareProfile(locale,model.id,model.identity?.rule);
 const talents=[...new Set([...model.chips,...(profile?[profile.trait]:[])])];
 if(talents.length){
  ctx.fillStyle=paint.accent;
  fitted(ctx,labels.talent,540,805,912,26,22,500);
  ctx.fillStyle="#fff5e6";
  fitted(ctx,talents.join("  ·  "),540,857,912,46,30,700);
 }
 line(ctx,84,892,996,892,paint.line,1.5);
 const fields:PersonalField[]=[];
 if(profile){
  fields.push({label:labels.style,value:profile.style,size:42,weight:600,color:"#fff5e6"});
  fields.push({label:labels.contrast,value:profile.contrast,size:38,weight:400,color:"#e9e0d2"});
 }else{
  // Never invent a secondary tendency for an incomplete or tied chart.
  const core=fortuneShareBaseCore(model.id,fortuneLocale(locale));
  if(core)fields.push({label:labels.style,value:core,size:38,weight:400,color:"#e9e0d2"});
 }
 personalFields(ctx,fields,paint);
 line(ctx,84,1166,996,1166,paint.line,1.5);
 ctx.textAlign="center";ctx.fillStyle=paint.accent;
 fitted(ctx,invite.question,540,1212,920,36,25,600);
 ctx.fillStyle="#e9e0d2";
 fitted(ctx,invite.free+"  ·  "+model.cta.slice(invite.question.length).trim(),540,1265,920,27,22,400);
 drawFrame(ctx,paint);
 ctx.restore();
 return canvas;
}
export function collectiblePngFile(canvas:HTMLCanvasElement,name="crew-fortune.png"):File{
 const data=canvas.toDataURL("image/png"),binary=atob(data.split(",")[1]||"");
 const bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 return new File([bytes],name,{type:"image/png"});
}
/** No fake success: the caller owns download/copy UX. Cancellation is not a failure. */
export async function nativeCollectibleShare(file:File,message:string,url:string):Promise<"shared"|"cancelled"|"unsupported">{
 if(!navigator.share)return "unsupported";
 const canFile=typeof navigator.canShare==="function"&&navigator.canShare({files:[file]});
 try{
  if(canFile)await navigator.share({title:"Koolo Fortune",files:[file],text:message});
  else await navigator.share({title:"Koolo Fortune",text:message.endsWith(url)?message.slice(0,-url.length).trim():message,url});
  return "shared";
 }catch(error){
  if((error as Error)?.name==="AbortError")return "cancelled";
  throw error;
 }
}
