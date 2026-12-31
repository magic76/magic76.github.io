import {useMemo,useState} from "react";
import {useTranslation} from "react-i18next";
import {Link,useNavigate} from "react-router-dom";
import zoe from "../../../assets/friends/crew_friend_zoe.webp";
import {history} from "../lib/runtime";
import {CUSTOM_SCENARIO_PATH} from "../teacher/customScenario";
import {personalMemoryEnabled,setPersonalMemoryEnabled} from "../teacher/studentMemory";
import {copyFor,scenario} from "./firstSentenceData";
import {choices,clearPrescription,indices,lifeChoices,nextSentences,readPrescription,remindChoices,savePrescription,sentences,type Prescription} from "./prescription";
import "./prescriptionCard.css";

type Field="scene"|"state"|"topic"|"style"|"life"|"remind";
const dims=[["fluency_score","fluency"],["vocab_score","vocab"],["grammar_score","grammar"]] as const;

export default function PrescriptionCard(){
 const {i18n}=useTranslation("common");
 const zh=(i18n.resolvedLanguage||i18n.language)==="zh-TW";
 const copy=copyFor(zh),navigate=useNavigate();
 const [plan,setPlan]=useState<Prescription|null>(()=>readPrescription());
 const [expanded,setExpanded]=useState(false);
 const [open,setOpen]=useState<Field|null>(null);
 const [reply,setReply]=useState("");
 const [memory,setMemory]=useState(()=>{try{return personalMemoryEnabled()}catch{return true}});
 const [confirmDelete,setConfirmDelete]=useState(false);
 const [dim,setDim]=useState(0);
 const reports=useMemo(()=>history("teacher").filter((x:any)=>x?.report&&dims.some(([k])=>Number.isFinite(x.report[k]))),[]);
 const recent=reports.slice(0,5).reverse();
 const last=reports[0]?.report;
 const t=zh?{
  title:"我記得的你",
  empty:"還沒設定口說練習方式",emptySub:"回答四個小問題，我會依你的卡點和話題陪你練。",
  start:"30 秒找到你的第一句",source:"你選的",unset:"還沒選",
  fields:["卡住場景","你的狀態","想聊的話題","陪練方式","生活階段","提醒時間"],
  memory:"學習記憶",memoryOn:"開著：練習設定存在這台裝置，關掉就只留這次瀏覽。",
  memoryOff:"關著：練習設定只留這次瀏覽，關掉分頁就沒了。",
  del:"刪除學習檔案",delAsk:"確定清除口說練習設定？",delYes:"確定刪除",cancel:"取消",
  redo:"重新回答問卷",trend:"評分趨勢",trendSub:"最近五次通話，跟你自己比。",
  dimNames:["流暢度","詞彙","文法"],noReport:"跟老師聊完一次，這裡會出現你的進步曲線。",
  oneReport:"再聊一次就能看到趨勢。",fromTo:(a:number,b:number,d:number)=>`從 ${a} 到 ${b}，${d>0?`進步 ${d} 分`:d<0?`退了 ${-d} 分`:"持平"}，跟你自己比的。`,
  up:(n:string)=>`${n}在往上走，這是你一次一次開口換來的。`,
  flat:(n:string)=>`${n}先穩住沒關係，開口的次數比分數重要。`,
  down:(n:string)=>`${n}這次低一點很正常，狀態本來就有起伏，我們慢慢來。`,
  lastTitle:"上次通話的報告",good:"做得好",fix:"修一個地方就好",focus:"下次重點",
  tomorrow:"明天的下一句",practice:"跟 Zoe 練這一句",
  whyFocus:(f:string)=>`老師上次說下次重點：${f}`,
  whyScene:"照你的練習偏好，下一句往前一步。",
  changed:(label:string,value:string)=>`好，「${label}」改成「${value}」，之後我就照這樣陪你。`,
  deleted:"刪好了，我不會再記得這些。想重新開始，隨時再答一次。",
 }:{
  title:"What I remember about you",
  empty:"No speaking plan yet",emptySub:"Four quick questions and I’ll know where you get stuck and how you like to practice.",
  start:"Find your first sentence in 30 seconds",source:"You chose this",unset:"Not chosen yet",
  fields:["Where you freeze","How it feels","Topic","Coaching style","Life stage","Reminder"],
  memory:"Learning memory",memoryOn:"On: your plan stays on this device. Turn it off to keep it for this visit only.",
  memoryOff:"Off: your plan stays for this visit only.",
  del:"Delete learning profile",delAsk:"Delete your speaking plan?",delYes:"Yes, delete",cancel:"Cancel",
  redo:"Answer the questions again",trend:"Score trend",trendSub:"Your last five calls, compared with yourself.",
  dimNames:["Fluency","Vocabulary","Grammar"],noReport:"Chat with your teacher once and your progress curve will appear here.",
  oneReport:"One more chat and you’ll see a trend.",fromTo:(a:number,b:number,d:number)=>`From ${a} to ${b}, ${d>0?`up ${d}`:d<0?`down ${-d}`:"steady"}, compared with yourself.`,
  up:(n:string)=>`Your ${n.toLowerCase()} is climbing. That’s what showing up does.`,
  flat:(_n:string)=>`Holding steady is fine. Showing up matters more than the score.`,
  down:(_n:string)=>`A dip is normal. We’ll take it one line at a time.`,
  lastTitle:"Your last report",good:"What went well",fix:"One thing to fix",focus:"Next focus",
  tomorrow:"Tomorrow’s sentence",practice:"Practice this with Zoe",
  whyFocus:(f:string)=>`Your teacher’s next focus: ${f}`,
  whyScene:"One step beyond your plan’s first sentence.",
  changed:(label:string,value:string)=>`Done. “${label}” is now “${value}”. That’s how I’ll coach you.`,
  deleted:"Deleted. I won’t remember any of that. Start again whenever you like.",
 };
 const fieldValues:Record<Field,readonly string[]>={scene:choices[0],state:choices[1],topic:choices[2],style:choices[3],life:lifeChoices,remind:remindChoices};
 const fieldLabels:Record<Field,string[]>={scene:copy.chips[0],state:copy.chips[1],topic:copy.chips[2],style:copy.chips[3],life:copy.lifeChips,remind:copy.remindChips};
 const fieldKeys=Object.keys(fieldValues) as Field[];
 function change(field:Field,index:number){
  if(!plan)return;
  const value=fieldValues[field][index];
  const next={...plan,[field]:value,updatedAt:Date.now()} as Prescription;
  if(field==="scene")next.firstSentence=sentences[index];
  savePrescription(next);setPlan(next);setOpen(null);
  setReply(t.changed(t.fields[fieldKeys.indexOf(field)],fieldLabels[field][index]));
 }
 function toggleMemory(){
  const next=!memory;setMemory(next);
  try{setPersonalMemoryEnabled(next)}catch{/* Consent storage may be restricted. */}
  if(plan)savePrescription({...plan,updatedAt:Date.now()});
 }
 function remove(){
  clearPrescription();setPlan(null);setConfirmDelete(false);setReply(t.deleted);
 }
 const takeaway=Array.isArray(last?.takeaways)?last.takeaways.find((x:any)=>typeof x?.phrase==="string"&&x.phrase.trim()):null;
 const tomorrow=takeaway?.phrase||(plan?nextSentences[indices(plan)[0]]:null);
 const scores=recent.map((x:any)=>x.report[dims[dim][0]]).filter((n:any)=>Number.isFinite(n));
 const delta=scores.length>1?scores[scores.length-1]-scores[0]:0;
 function practice(){
  if(!plan||!tomorrow)return;
  const tail=zh?` 明天先練這一句：“${tomorrow}”`:` Start with this line: “${tomorrow}”`;
  const script=(scenario(plan,zh).slice(0,500-tail.length)+tail).slice(0,500);
  navigate(CUSTOM_SCENARIO_PATH,{state:{customScenario:script}});
 }
 const summary=plan
  ?([fieldValues.scene.indexOf(plan.scene),fieldValues.style.indexOf(plan.style)]
    .map((idx,k)=>idx>=0?(k===0?fieldLabels.scene[idx]:fieldLabels.style[idx]):"")
    .filter(Boolean).join(" · ")||t.source)
  :(zh?"還沒設定口說練習方式 · 點此設定":"No speaking plan yet · Tap to set up");
 return <section className={"pc-card"+(expanded?" is-open":"")} aria-label={t.title}>
  <button type="button" className="pc-toggle" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>
   <img src={zoe} width="36" height="36" alt="Zoe"/>
   <span className="pc-toggle-copy">
    <strong>{t.title}</strong>
    <small>{summary}</small>
   </span>
   <span className="pc-chevron" aria-hidden="true">▾</span>
  </button>
  {expanded&&<div className="pc-body">
  {reply&&<div className="pc-reply"><img src={zoe} width="36" height="36" alt=""/><p>{reply}</p></div>}
  {!plan&&<><p className="pc-empty-sub">{t.emptySub}</p><Link className="pc-main" to="/first-sentence">{t.start}</Link></>}
  {plan&&<>
   <div className="pc-fields">
    {fieldKeys.map((field,i)=>{
     const value=plan[field] as string|undefined;
     const index=value?fieldValues[field].indexOf(value):-1;
     return <div className="pc-field" key={field}>
      <button className="pc-chip" aria-expanded={open===field} onClick={()=>setOpen(open===field?null:field)}>
       <small>{t.fields[i]} · {t.source}</small>
       <strong>{index>=0?fieldLabels[field][index]:t.unset}</strong>
      </button>
      {open===field&&<div className="pc-options">
       {fieldLabels[field].map((label,j)=>
        <button key={label} data-on={j===index} onClick={()=>change(field,j)}>{label}</button>)}
      </div>}
     </div>;
    })}
   </div>
  </>}
  <div className="pc-trend">
   <h3>{t.trend}</h3><p>{t.trendSub}</p>
   {recent.length===0?<p className="pc-note">{t.noReport}</p>:<>
    <div className="pc-tabs" role="tablist">
     {t.dimNames.map((name,i)=><button key={name} role="tab" aria-selected={dim===i} data-on={dim===i} onClick={()=>setDim(i)}>{name}</button>)}
    </div>
    <div className="pc-bars">
     {scores.map((score:number,i:number)=><div className="pc-bar" key={i}>
      <b>{score}</b><i style={{height:`${Math.max(14,Math.min(96,score*0.95))}px`}}/>
      <span>{i===scores.length-1?(zh?"最近":"Latest"):`${i+1}`}</span></div>)}
    </div>
    <p className="pc-note">{scores.length===1?t.oneReport:t.fromTo(scores[0],scores[scores.length-1],delta)}</p>
    {scores.length>1&&<p className="pc-note">{delta>2?t.up(t.dimNames[dim]):delta<-2?t.down(t.dimNames[dim]):t.flat(t.dimNames[dim])}</p>}
   </>}
  </div>
  {last&&<div className="pc-report">
   <h3>{t.lastTitle}</h3>
   {last.strengths&&<p><strong>{t.good}：</strong>{String(last.strengths)}</p>}
   {Array.isArray(last.recasts)&&last.recasts[0]&&<p><strong>{t.fix}：</strong>{String(last.recasts[0].original||"")} → {String(last.recasts[0].corrected||"")}</p>}
   {last.next_focus&&<p><strong>{t.focus}：</strong>{String(last.next_focus)}</p>}
  </div>}
  {plan&&tomorrow&&<div className="pc-tomorrow">
   <small>{t.tomorrow}</small>
   <p lang="en">{tomorrow}</p>
   {takeaway?.translation&&<span>{String(takeaway.translation)}</span>}
   <span>{last?.next_focus?t.whyFocus(String(last.next_focus)):t.whyScene}</span>
   <button className="pc-main" onClick={practice}>{t.practice}</button>
  </div>}
  {plan&&<div className="pc-controls">
   <div className="pc-memory">
    <div><strong>{t.memory}</strong><small>{memory?t.memoryOn:t.memoryOff}</small></div>
    <button role="switch" aria-checked={memory} aria-label={t.memory} data-on={memory} onClick={toggleMemory}><i/></button>
   </div>
   <div className="pc-links">
    <Link to="/first-sentence">{t.redo}</Link>
    {!confirmDelete?<button onClick={()=>setConfirmDelete(true)}>{t.del}</button>
     :<span>{t.delAsk} <button onClick={remove}>{t.delYes}</button> <button onClick={()=>setConfirmDelete(false)}>{t.cancel}</button></span>}
   </div>
  </div>}
  </div>}
 </section>;
}
