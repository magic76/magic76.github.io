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
/** Two balanced lines at most, without ellipsis or loss of a curated phrase. */
function personalText(ctx:CanvasRenderingContext2D,value:string,x:number,y:number,maxWidth=912){
 const size=37;
 ctx.font="500 "+size+"px system-ui,sans-serif";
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
 const font=Math.max(27,Math.min(size,Math.floor(size*maxWidth/Math.max(1,widest))));
 ctx.font="500 "+font+"px system-ui,sans-serif";
 lines.forEach((text,i)=>ctx.fillText(text,x,y+i*43,maxWidth));
}
function personalRow(ctx:CanvasRenderingContext2D,label:string,value:string,y:number,paint:Palette,singleLine=false){
 ctx.textAlign="left";ctx.fillStyle=paint.accent;
 fitted(ctx,label,84,y,912,27,22,700);
 ctx.fillStyle="#f5f1e9";
 if(singleLine)fitted(ctx,value,84,y+40,912,37,27,500);
 else personalText(ctx,value,84,y+40);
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
 fitted(ctx,"✦  "+model.modeLabel+"  ✦",540,683,900,28,22,600);
 fitted(ctx,model.title,540,755,936,82,42,800);
 const labels=fortuneShareLabels(locale);
 const profile=fortuneShareProfile(locale,model.id,model.identity?.rule);
 const talents=[...new Set([...model.chips,...(profile?[profile.trait]:[])])];
 line(ctx,84,782,996,782,paint.line,1.5);
 if(profile){
  personalRow(ctx,labels.talent,talents.join("  ·  "),815,paint,true);
  personalRow(ctx,labels.style,profile.style,900,paint);
  personalRow(ctx,labels.contrast,profile.contrast,1020,paint);
 }else{
  // Never invent a secondary tendency for an incomplete or tied chart.
  if(talents.length)personalRow(ctx,labels.talent,talents.join("  ·  "),850,paint,true);
  const core=fortuneShareBaseCore(model.id,fortuneLocale(locale));
  if(core)personalRow(ctx,labels.style,core,970,paint);
 }
 ctx.textAlign="center";ctx.fillStyle="#e9e0d2";
 fitted(ctx,invite.fallback,540,1145,920,23,18,400);
 line(ctx,84,1165,996,1165,paint.line,1.5);
 ctx.fillStyle=paint.accent;
 fitted(ctx,invite.question,540,1209,920,36,25);
 ctx.fillStyle="#f5f1e9";
 fitted(ctx,invite.free,540,1250,920,26,20,600);
 fitted(ctx,model.cta.slice(invite.question.length).trim(),540,1285,930,25,20,500);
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
