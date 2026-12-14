import {ASSESSMENT_AXES,assessmentAxisValues} from "../live/englishAssessment.mjs";
import {createShareCanvas,drawWrappedText} from "../lib/shareCardCanvas";
import type {EnglishAssessmentResult} from "./englishAssessmentResult";

export function buildEnglishAssessmentShareCard(result:EnglishAssessmentResult,title:string,labels:string[],unassessed:string,note:string){
 const {canvas,ctx}=createShareCanvas("blue");
 ctx.fillStyle="#dbeafe";ctx.font="600 48px system-ui, sans-serif";
 drawWrappedText(ctx,title,70,214,940,54,2);
 ctx.fillStyle="#ffffff";ctx.font="800 130px system-ui, sans-serif";ctx.fillText(result.level,70,374);
 ctx.fillStyle="#bfdbfe";ctx.font="500 36px system-ui, sans-serif";ctx.fillText("AI · CEFR",340,349);
 const values=assessmentAxisValues(result),cx=540,cy=632,radius=190;
 const point=(i:number,r:number)=>{
  const angle=i*2*Math.PI/ASSESSMENT_AXES.length-Math.PI/2;
  return [cx+Math.cos(angle)*r,cy+Math.sin(angle)*r] as const;
 };
 function polygon(coords:readonly (readonly [number,number])[]){
  ctx.beginPath();coords.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
 }
 ctx.lineWidth=2;ctx.strokeStyle="#ffffff38";
 for(let n=1;n<=4;n++){polygon(ASSESSMENT_AXES.map((_,i)=>point(i,radius*n/4)));ctx.stroke()}
 ASSESSMENT_AXES.forEach((_,i)=>{
  const [x,y]=point(i,radius);ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(x,y);ctx.stroke();
  const [lx,ly]=point(i,radius+35);ctx.fillStyle="#dbeafe";ctx.font="600 28px system-ui, sans-serif";
  ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(i+1),lx,ly);
 });
 ctx.textAlign="left";ctx.textBaseline="alphabetic";
 const coords=values.map((v,i)=>v===null?null:point(i,radius*v/4));
 ctx.strokeStyle="#60a5fa";ctx.lineWidth=5;
 if(coords.every(c=>c!==null)){
  polygon(coords.filter((c):c is readonly [number,number]=>c!==null));ctx.fillStyle="#60a5fa59";ctx.fill();ctx.stroke();
 }else{
  coords.forEach((c,i)=>{const next=coords[(i+1)%coords.length];if(c&&next){ctx.beginPath();ctx.moveTo(...c);ctx.lineTo(...next);ctx.stroke()}});
 }
 coords.forEach(c=>{if(c){ctx.beginPath();ctx.arc(c[0],c[1],8,0,Math.PI*2);ctx.fillStyle="#93c5fd";ctx.fill()}});
 ASSESSMENT_AXES.forEach((skill,i)=>{
  const x=70+(i%2)*480,y=870+Math.floor(i/2)*92;
  ctx.fillStyle="#dbeafe";ctx.font="500 29px system-ui, sans-serif";ctx.fillText((i+1)+". "+labels[i],x,y,440);
  ctx.fillStyle="#ffffff";ctx.font="700 36px system-ui, sans-serif";ctx.fillText(result[skill]??unassessed,x,y+43,440);
 });
 ctx.fillStyle="#bfdbfe";ctx.font="400 28px system-ui, sans-serif";
 drawWrappedText(ctx,note,70,1165,940,33,2);
 return canvas;
}
