import {ASSESSMENT_AXES,assessmentAxisValues} from "../live/englishAssessment.mjs";
import "./englishAssessment.css";
import type {EnglishAssessmentResult} from "./englishAssessmentResult";
const point=(index:number,radius:number)=>{
 const angle=index*2*Math.PI/ASSESSMENT_AXES.length-Math.PI/2;
 return [120+Math.cos(angle)*radius,108+Math.sin(angle)*radius] as const;
};
const points=(radius:number)=>ASSESSMENT_AXES.map((_,i)=>point(i,radius).join(",")).join(" ");
export function EnglishAssessmentRadar({result,labels,title,unassessed,initial,initialLabel,latestLabel}:{result:EnglishAssessmentResult;labels:string[];title:string;unassessed:string;initial?:EnglishAssessmentResult|null;initialLabel?:string;latestLabel?:string}){
 const values=assessmentAxisValues(result),all=values.every(v=>v!==null);
 const coords=values.map((v,i)=>v===null?null:point(i,v*20));
 const previous=initial?assessmentAxisValues(initial).map((v,i)=>v===null?null:point(i,v*20)):null;
 return <div style={{display:"grid",gap:8,minWidth:0}}>
  <h3 style={{margin:0}}>{title}</h3>
  <svg viewBox="0 0 240 216" role="img" aria-label={title+": "+ASSESSMENT_AXES.map((skill,i)=>labels[i]+" "+(result[skill]??unassessed)).join(" · ")} style={{width:"100%",maxWidth:340,margin:"0 auto",display:"block",color:"inherit"}}>
   {[20,40,60,80].map(r=><polygon key={r} points={points(r)} fill="none" stroke="currentColor" strokeOpacity=".19"/>)}
   {ASSESSMENT_AXES.map((skill,i)=>{const [x,y]=point(i,80),[lx,ly]=point(i,97);return <g key={skill}><line x1="120" y1="108" x2={x} y2={y} stroke="currentColor" strokeOpacity=".2"/><text x={lx} y={ly} dy=".35em" textAnchor="middle" fontSize="11" fill="currentColor">{i+1}</text></g>})}
   {previous&&<g opacity=".8" stroke="currentColor" fill="none" strokeDasharray="4 3">
    {previous.every(c=>c!==null)?<polygon points={previous.map(c=>c?.join(",")).join(" ")} strokeWidth="1.5"/>:previous.map((c,i)=>{const next=previous[(i+1)%previous.length];return c&&next?<line key={i} x1={c[0]} y1={c[1]} x2={next[0]} y2={next[1]} strokeWidth="1.5"/>:null})}
    {previous.map((c,i)=>c?<circle key={i} cx={c[0]} cy={c[1]} r="2.5" strokeDasharray="none"/>:null)}
   </g>}
   <g className="english-assessment-radar-result">
   {all?<polygon points={coords.map(c=>c?.join(",")).join(" ")} fill="#93c5fd" fillOpacity=".40" stroke="#3b82f6" strokeWidth="2"/>:coords.map((c,i)=>{const next=coords[(i+1)%coords.length];return c&&next?<line key={i} x1={c[0]} y1={c[1]} x2={next[0]} y2={next[1]} stroke="#3b82f6" strokeWidth="2"/>:null})}
   {coords.map((c,i)=>c?<circle key={i} cx={c[0]} cy={c[1]} r="4" fill="#3b82f6" stroke="currentColor" strokeOpacity=".35"/>:null)}
   </g>
  </svg>
  {initial&&<div className="crew-growth-legend"><span><i aria-hidden="true"/> {initialLabel}</span><span><i aria-hidden="true"/> {latestLabel}</span></div>}
  <div className="meta" style={{textAlign:"center"}}>A1 · A2 · B1 · B2</div>
  <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
   {ASSESSMENT_AXES.map((skill,i)=><div key={skill} style={{border:"1px solid currentColor",borderColor:"color-mix(in srgb,currentColor 15%,transparent)",borderRadius:10,padding:10,minWidth:0,overflowWrap:"anywhere"}}><small>{i+1}. {labels[i]}</small><p style={{margin:"4px 0 0"}}>{initial&&<span>{initial[skill]??unassessed} → </span>}<strong>{result[skill]??unassessed}</strong></p></div>)}
  </div>
 </div>;
}
