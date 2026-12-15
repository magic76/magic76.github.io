import {useId,useEffect,useRef,useState,type KeyboardEvent} from "react";
import {mirrorText} from "./mirrorCopy.mjs";
import {QuickDialog} from "../components/QuickDialog";
import {mirrorBirthParts,type MirrorBirthParts} from "./timeMirror.mjs";

const STEP=44;
const pad=(n:number)=>String(n).padStart(2,"0");
type WheelProps={label:string;min:number;max:number;value:number;onChange:(value:number)=>void};
function BirthWheel({label,min,max,value,onChange}:WheelProps){
 const ref=useRef<HTMLDivElement>(null),id=useId(),fromScroll=useRef(false);
 const options=Array.from({length:max-min+1},(_,i)=>min+i);
 useEffect(()=>{
  // The native dialog enters the top layer in its parent effect. Initialize once visible.
  const align=()=>{const node=ref.current;if(node&&node.clientHeight)node.scrollTop=(value-min)*STEP};
  if(fromScroll.current){fromScroll.current=false;return}
  align();const frame=requestAnimationFrame(align);
  return()=>cancelAnimationFrame(frame);
 },[min,max,value]);
 const choose=(next:number)=>{
  const n=Math.max(min,Math.min(max,next));
  if(ref.current)ref.current.scrollTop=(n-min)*STEP;
  onChange(n);
 };
 const scroll=()=>{
  const node=ref.current;if(!node||!node.clientHeight)return;
  const next=Math.max(min,Math.min(max,min+Math.round(node.scrollTop/STEP)));
  if(next!==value){fromScroll.current=true;onChange(next)}
 };
 const keyboard=(event:KeyboardEvent<HTMLDivElement>)=>{
  let next=value;
  if(event.key==="ArrowUp")next--;else if(event.key==="ArrowDown")next++;
  else if(event.key==="PageUp")next-=5;else if(event.key==="PageDown")next+=5;
  else if(event.key==="Home")next=min;else if(event.key==="End")next=max;else return;
  event.preventDefault();choose(next);
 };
 return <div className="mirror-birth-column">
  <span>{label}</span>
  <div className="mirror-birth-scroll" ref={ref} role="listbox" tabIndex={0} aria-label={label} aria-activedescendant={id+"-"+value} onScroll={scroll} onKeyDown={keyboard}>
   {options.map(n=><button key={n} id={id+"-"+n} role="option" aria-selected={value===n} type="button" tabIndex={-1} onClick={()=>choose(n)}>{max>100?n:pad(n)}</button>)}
  </div>
 </div>;
}
type Props={en:boolean;locale?:string;birthDate:string;birthTime:string;today:string;onClose:()=>void;onConfirm:(date:string,time:string)=>void};
export function BirthDateTimeDrawer({en,locale=en?"en":"zh-TW",birthDate,birthTime,today,onClose,onConfirm}:Props){
 const t=(zh:string,english:string)=>mirrorText(locale,zh,english);
 const maxYear=Number(today.slice(0,4));
 const [unknown,setUnknown]=useState(birthTime==="unknown");
 const [draft,setDraft]=useState(()=>{
  const [year,month,day]=(birthDate||"").split("-").map(Number),[hour,minute]=(birthTime||"").split(":").map(Number);
  return mirrorBirthParts({year:year||maxYear-30,month:month||1,day:day||1,hour:birthTime&&birthTime!=="unknown"?hour:12,minute:birthTime&&birthTime!=="unknown"?minute:0},today);
 });
 const selected=mirrorBirthParts(draft,today);
 const update=(key:keyof MirrorBirthParts,value:number)=>setDraft(previous=>mirrorBirthParts({...previous,[key]:value},today));
 const date=selected.year+"-"+pad(selected.month)+"-"+pad(selected.day),time=pad(selected.hour)+":"+pad(selected.minute);
 const columns:{key:keyof MirrorBirthParts;label:string;min:number;max:number}[]=[
  {key:"year",label:t("年","Year"),min:1900,max:maxYear},
  {key:"month",label:t("月","Month"),min:1,max:selected.monthMax},
  {key:"day",label:t("日","Day"),min:1,max:selected.dayMax},
  {key:"hour",label:t("時","Hour"),min:0,max:23},
  {key:"minute",label:t("分","Min"),min:0,max:59}
 ];
 return <QuickDialog title={t("出生年月日時","Birth date & time")} onClose={onClose}>
  <div className="mirror-birth-wheel">
   <p className="mirror-birth-preview">{date.replace(/-/g,"/")} <strong>{unknown?(t("時間不知道","Time unknown")):time}</strong></p>
   <p className="mirror-birth-hint">{t("國曆 · 當地時間（24 小時制）","Gregorian calendar · local time (24-hour)")}</p>
   <button type="button" className="mirror-unknown" aria-pressed={unknown} onClick={()=>setUnknown(!unknown)}>{t("不知道出生時間","I don’t know my birth time")}</button>
   <div className="mirror-birth-columns" data-unknown={unknown}>{columns.filter(c=>!unknown||c.key!=="hour"&&c.key!=="minute").map(({key,label,min,max})=><BirthWheel key={key} label={label} min={min} max={max} value={selected[key]} onChange={value=>update(key,value)}/>)}</div>
   <div className="mirror-birth-actions"><button type="button" className="btn secondary" onClick={onClose}>{t("取消","Cancel")}</button><button type="button" className="btn" onClick={()=>onConfirm(date,unknown?"unknown":time)}>{t("確認","Confirm")}</button></div>
  </div>
 </QuickDialog>;
}
