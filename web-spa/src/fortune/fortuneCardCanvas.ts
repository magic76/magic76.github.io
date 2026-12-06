import type {FortuneCardModel} from "./fortuneCardModel";
import {fortuneCopy,fortuneLocale} from "./fortuneJourneyI18n";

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
type Copy={headings:readonly [string,string,string];action:string;reminder:string;traits:string};
const cardCopy:Record<string,Copy>={
 "zh-TW":{headings:["命格輪廓","行動線索","成長提醒"],action:"從這兩個特質出發，回想自己在合作、抉擇與面對改變時，通常怎麼開始第一步。",reminder:"遇到壓力或不同意見時，試著多留一些選擇空間。命格是一個反思線索，不是替自己貼上的標籤。",traits:"命格關鍵詞"},
 en:{headings:["Archetype","Your approach","Growth reminder"],action:"Use these traits to reflect on how you collaborate, choose a direction and take your first step.",reminder:"When pressure rises or views differ, leave room for another approach. A card is a prompt for reflection, not a verdict.",traits:"Key traits"},
 ja:{headings:["タイプの特徴","行動のヒント","成長のヒント"],action:"この特徴をヒントに、協力するときや大切な選択をするときの自分の行動を振り返ってみましょう。",reminder:"意見が分かれたときは別の選択肢にも目を向けましょう。このカードは自己理解のためのヒントです。",traits:"特徴"},
 es:{headings:["Tu arquetipo","Cómo actúas","Para crecer"],action:"Usa estos rasgos para reflexionar sobre cómo colaboras, decides y das el primer paso.",reminder:"Ante la presión o el desacuerdo, considera otra perspectiva. La carta invita a reflexionar, no a etiquetarte.",traits:"Rasgos clave"},
 "pt-BR":{headings:["Seu arquétipo","Como você age","Para evoluir"],action:"Use esses traços para pensar em como você colabora, toma decisões e dá o primeiro passo.",reminder:"Diante de pressão ou divergências, considere outras opções. Esta carta é um convite à reflexão, não um rótulo.",traits:"Traços principais"},
 id:{headings:["Arketipemu","Cara bertindak","Untuk berkembang"],action:"Gunakan sifat ini untuk merenungkan caramu bekerja sama, memilih arah, dan mengambil langkah pertama.",reminder:"Saat tertekan atau berbeda pendapat, sisakan ruang untuk cara lain. Kartu ini bahan refleksi, bukan label.",traits:"Sifat utama"},
 fr:{headings:["Votre archétype","Votre approche","Piste de progrès"],action:"Ces traits invitent à réfléchir à votre façon de collaborer, de choisir et de faire le premier pas.",reminder:"Sous pression ou en cas de désaccord, envisagez une autre voie. Cette carte invite à réfléchir, sans vous définir.",traits:"Traits clés"},
 de:{headings:["Dein Archetyp","Deine Herangehensweise","Impuls zum Wachsen"],action:"Nutze diese Merkmale, um über Zusammenarbeit, Entscheidungen und erste Schritte nachzudenken.",reminder:"Bei Druck oder Meinungsverschiedenheiten lohnt sich ein zweiter Blick. Die Karte ist ein Denkanstoß, kein Urteil.",traits:"Merkmale"},
 ko:{headings:["나의 유형","행동의 단서","성장을 위한 힌트"],action:"이 특징을 통해 협업하고 선택하고 첫걸음을 내딛는 자신의 방식을 돌아보세요.",reminder:"압박이나 의견 차이가 있을 때 다른 선택지도 떠올려 보세요. 이 카드는 자기 성찰을 위한 힌트입니다.",traits:"핵심 특성"},
 vi:{headings:["Kiểu tính cách","Cách hành động","Gợi ý phát triển"],action:"Hãy dùng những đặc điểm này để suy ngẫm về cách bạn hợp tác, lựa chọn và bắt đầu hành động.",reminder:"Khi áp lực hoặc bất đồng xuất hiện, hãy cân nhắc hướng khác. Lá thẻ là gợi ý tự nhìn lại, không phải nhãn dán.",traits:"Đặc điểm chính"},
 th:{headings:["ลักษณะของคุณ","แนวทางการลงมือทำ","แนวทางเติบโต"],action:"ใช้ลักษณะเหล่านี้ทบทวนวิธีร่วมมือ ตัดสินใจ และเริ่มลงมือของคุณ",reminder:"เมื่อเผชิญแรงกดดันหรือความเห็นต่าง ลองเปิดใจต่อทางเลือกอื่น การ์ดนี้ช่วยให้ทบทวนตัวเอง ไม่ใช่คำตัดสิน",traits:"ลักษณะเด่น"}
};

function line(ctx:CanvasRenderingContext2D,x1:number,y1:number,x2:number,y2:number,color:string,width=2){
 ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
}
function wrap(ctx:CanvasRenderingContext2D,value:string,maxWidth:number):string[]{
 // Keep words together in space-delimited languages, while allowing CJK wrapping.
 const tokens=value.trim().replace(/\s+/g," ").match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}][，。！？、；：…」』）】]*|[^\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+|\s+/gu)||[];
 const out:string[]=[];let current="";
 for(const token of tokens){
  if(current&&ctx.measureText(current+token).width>maxWidth){out.push(current.trim());current=""}
  if(ctx.measureText(token).width>maxWidth){
   for(const ch of Array.from(token)){
    if(current&&ctx.measureText(current+ch).width>maxWidth){out.push(current.trim());current=""}
    current+=ch;
   }
  }else if(current||token.trim())current+=token;
 }
 if(current.trim())out.push(current.trim());
 return out;
}
function drawWrapped(ctx:CanvasRenderingContext2D,value:string,x:number,y:number,maxWidth:number,maxLines:number,maxSize:number,minSize:number,step:number,center=false){
 let size=maxSize,lines:string[]=[];
 for(;size>=minSize;size--){
  ctx.font="400 "+size+"px system-ui,sans-serif";
  lines=wrap(ctx,value,maxWidth);
  if(lines.length<=maxLines||size===minSize)break;
 }
 if(lines.length>maxLines){
  lines=lines.slice(0,maxLines);
  const last=Array.from(lines[maxLines-1]);
  while(last.length&&ctx.measureText(last.join("")+"…").width>maxWidth)last.pop();
  lines[maxLines-1]=last.join("").trimEnd()+"…";
 }
 // Avoid an almost empty final line in the centered archetype description.
 if(center&&lines.length===2){
  const target=Math.min(maxWidth,Math.ceil(ctx.measureText(value.trim()).width/2)+size*2);
  const balanced=wrap(ctx,value,target);
  if(balanced.length===2)lines=balanced;
 }
 const first=center?y-(lines.length-1)*step/2:y;
 lines.forEach((t,i)=>ctx.fillText(t,x,first+i*step,maxWidth));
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
function section(ctx:CanvasRenderingContext2D,label:string,value:string,x:number,paint:Palette){
 ctx.fillStyle=paint.accent;fitted(ctx,label,x,962,420,30,22);
 ctx.fillStyle="#f5f1e9";drawWrapped(ctx,value,x,1009,420,5,31,25,38);
}
/** generatedAt remains positional for existing consumers; timeless cards print no date. */
export function renderCollectibleCard(model:FortuneCardModel,art?:HTMLImageElement|null,_generatedAt:Date=new Date(),locale="zh-TW"):HTMLCanvasElement{
 const canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1350;
 const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas unavailable");
 const paint=cardPalette(model),lang=fortuneLocale(locale),copy=cardCopy[lang]||cardCopy.en;
 const invite=fortuneCopy(locale);
 const bg=ctx.createLinearGradient(0,0,1080,1350);
 bg.addColorStop(0,paint.top);bg.addColorStop(1,paint.bottom);
 ctx.save();cardSilhouette(ctx);ctx.clip();
 ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1350);
 ctx.fillStyle=paint.accent;ctx.textAlign="center";
 fitted(ctx,"Koolo FORTUNE",540,65,900,28,24,600);
 photo(ctx,model,art,paint);
 ctx.textAlign="center";ctx.fillStyle=paint.accent;
 fitted(ctx,"✦  "+model.modeLabel+"  ✦",540,687,920,26,22,600);
 fitted(ctx,model.title,540,771,936,82,42,800);
 ctx.fillStyle="#f5f1e9";
 fitted(ctx,model.chips.length?model.chips.join("  ·  "):invite.symbolic,540,817,930,31,23,500);
 const detail=model.identity,localized=lang==="zh-TW"||lang==="en";
 const primary=detail?.core&&localized?detail.core:model.tagline;
 const behavior=detail?.behavior&&localized?detail.behavior:copy.action;
 const tension=detail?.tension&&localized?detail.tension:copy.reminder;
 drawWrapped(ctx,primary,540,870,850,2,34,26,39,true);
 line(ctx,72,917,470,917,paint.line,1.5);line(ctx,610,917,1008,917,paint.line,1.5);
 ctx.fillStyle=paint.accent;ctx.font="24px system-ui,sans-serif";ctx.fillText("✦",540,925);
 ctx.textAlign="left";
 section(ctx,copy.headings[1],behavior,72,paint);
 line(ctx,540,949,540,1175,paint.line,1);
 section(ctx,copy.headings[2],tension,588,paint);
 line(ctx,72,1196,1008,1196,paint.line,1.5);
 ctx.textAlign="center";ctx.fillStyle=paint.accent;
 fitted(ctx,invite.question,540,1240,930,31,24);
 ctx.fillStyle="#f5f1e9";
 fitted(ctx,model.cta.slice(invite.question.length).trim(),540,1282,930,25,22,500);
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
