import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Icon} from "../components/Icon";
import {useClientReady} from "../lib/useClientReady";
import {currentDailyMilestones,EMPTY_MILESTONES,nextMilestoneOption,type DailyMilestones} from "../teacher/dailyMilestones";
import {learnStartOption,type LearnContinuation} from "../teacher/learnStartOptions";
import type {TeacherHomeLesson} from "../teacher/CurrentTeacherCard";

type Props={target:string;continuation:LearnContinuation|null;personalized?:TeacherHomeLesson|null;conversationHref:string;conversationState:unknown;dialogOpen:boolean;openFocus:(button:HTMLButtonElement)=>void;progressOnly?:boolean};
export function LearnDailyMilestones({target,continuation,personalized,conversationHref,conversationState,dialogOpen,openFocus,progressOnly}:Props){
 const ready=useClientReady();
 const [progress,setProgress]=useState(EMPTY_MILESTONES),[option,setOption]=useState(0);
 useEffect(()=>{
  if(!ready)return;
  const refresh=()=>setProgress(currentDailyMilestones());
  const onVisible=()=>{if(document.visibilityState==="visible")refresh()};
  refresh();window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",onVisible);
  return()=>{window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",onVisible)};
 },[ready,dialogOpen]);
 return <LearnDailyMilestonesView target={target} continuation={continuation} personalized={personalized} conversationHref={conversationHref} conversationState={conversationState} openFocus={openFocus} progress={progress} option={option} changeOption={()=>setOption(value=>nextMilestoneOption(value,2))} progressOnly={progressOnly}/>;
}
type ViewProps=Omit<Props,"dialogOpen">&{progress:DailyMilestones;option:number;changeOption:()=>void};
export function LearnDailyMilestonesView({target,continuation,personalized,conversationHref,conversationState,openFocus,progress,option,changeOption,progressOnly}:ViewProps){
 const {t}=useTranslation("teacher");
 const scenario=learnStartOption(target,"scenario",continuation),reading=learnStartOption(target,"reading",null);
 const recommended=target==="英文"&&personalized?{href:personalized.href,label:personalized.title,state:undefined}:{href:scenario.href,label:scenario.title||t("learnStart."+scenario.titleKey),state:undefined};
 const choices=[recommended,{href:conversationHref,label:t("learnDailyMilestones.topicChat"),state:conversationState}];
 const current=choices[option%choices.length];
 const nodes=[{key:"warmup",minutes:2,done:progress.warmup},{key:"goal",minutes:5,done:progress.goal},{key:"bonus",minutes:10,done:progress.bonus}];
 const cta=progress.goal?"bonusAction":progress.warmup?"continue":"start";
 return <div className="learn-daily-milestones">
  <div className="learn-daily-heading"><strong>{t("learnDailyMilestones.title")}</strong><span>{t("learnDailyMilestones.minutes",{count:Math.floor(progress.practiceSeconds/60)})}</span></div>
  <ol className="learn-daily-nodes">{nodes.map(node=><li key={node.key} className={node.done?"is-done":""}><span className="learn-daily-dot" aria-hidden="true">{node.done?"✓":node.minutes}</span><strong>{t("learnDailyMilestones."+node.key)}</strong><small>{t("learnDailyMilestones.duration",{count:node.minutes})}</small></li>)}</ol>
  {progressOnly?null:progress.goal?<p className="learn-daily-description">{t(progress.bonus?"learnDailyMilestones.bonusDone":"learnDailyMilestones.goalDone")} · {t("learnDailyMilestones.streak",{count:progress.streak})}</p>:<div className="learn-daily-next"><span>{progress.warmup?<>{t("learnDailyMilestones.topicHint")} · <strong>{current.label}</strong></>:t("learnDailyMilestones.warmupHint")}</span>{progress.warmup&&<button type="button" onClick={changeOption}>{t("learnDailyMilestones.change")}</button>}</div>}
  {!progressOnly&&!progress.bonus&&(progress.warmup||target!=="英文"?<Link className={progress.goal?"learn-daily-bonus":"crew-learn-teacher-start"} to={progress.warmup?current.href:reading.href} state={progress.warmup?current.state:undefined}>{!progress.goal&&<Icon name="mic"/>}{t("learnDailyMilestones."+cta)}</Link>:<button className="crew-learn-teacher-start" type="button" onClick={event=>openFocus(event.currentTarget)}><Icon name="mic"/>{t("learnDailyMilestones.start")}</button>)}
 </div>;
}
