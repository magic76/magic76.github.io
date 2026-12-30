import {useEffect,useState} from "react";
import {useTranslation} from "react-i18next";
import {useClientReady} from "../lib/useClientReady";
import {completedLessons} from "./courseProgress";
import {todayVocabulary} from "./vocabularyProgress";
import {currentLearningToday,DAILY_GOALS,DEFAULT_GOAL_MINUTES,getDailyGoalMinutes,setDailyGoalMinutes} from "./learningToday";
import "./todayLearning.css";

/** Native Learn's 'Today' block, backed by Web's actual device-local records. */
export function TodayLearningCard({compact=false}:{compact?:boolean}={}){
 const {t,i18n}=useTranslation("home");
 const ready=useClientReady();
 const[goal,setGoal]=useState<number>(DEFAULT_GOAL_MINUTES);
 useEffect(()=>{if(ready)setGoal(getDailyGoalMinutes())},[ready]);
 const progress=ready?currentLearningToday(goal):{practiceSeconds:0,sessionCount:0,progressPercent:0};
 const words=ready?todayVocabulary():0,courses=ready?completedLessons():0;
 const minutes=Math.floor(progress.practiceSeconds/60);
 const vocabPercent=Math.min(100,Math.round((words/20)*100));
 const displayPercent=Math.max(progress.progressPercent,vocabPercent);
 const goalReached=ready&&displayPercent===100&&(progress.sessionCount>0||words>=20);
 const locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const pills=<div className="crew-today-pills" aria-label={t("todayLearning.heading")}>
  <span data-done={words>=20||undefined} data-active={words>0||undefined}>{words>=20?"✓ ":""}{t("todayLearning.words")} {words}/20</span>
  <span data-done={progress.progressPercent===100&&progress.sessionCount>0||undefined} data-active={progress.sessionCount>0||undefined}>{progress.progressPercent===100&&progress.sessionCount>0?"✓ ":""}{zh?"開口":ja?"会話":"Speak"} {minutes} {t("todayLearning.minuteUnit")}</span>
  {courses>0&&<span data-active="true">{t("todayLearning.lessons")} {courses}</span>}
 </div>;
 if(compact)return <section className="crew-today-learning compact crew-today-learning-summary-only" data-goal-reached={goalReached} aria-label={t("todayLearning.heading")}>
  <div className="crew-today-compact-head"><div><strong>{t("todayLearning.summary",{minutes})}</strong><small>{t("todayLearning.sessions",{count:progress.sessionCount,goal})}</small></div><strong>{displayPercent}%</strong></div>
  <div className="crew-today-progress-track" role="progressbar" aria-label={t("todayLearning.progress")} aria-valuenow={displayPercent} aria-valuemin={0} aria-valuemax={100}><span style={{width:displayPercent+"%"}}/></div>
  {pills}
  <details className="crew-today-compact-more"><summary>{t("sectionHubs.learn.syncInfo")}</summary>
   <div className="crew-today-compact-detail"><label className="crew-today-learning-goal">{t("todayLearning.goal")}<select aria-label={t("todayLearning.goalAria")} value={goal} onChange={event=>{const next=Number(event.target.value);setGoal(next);setDailyGoalMinutes(next)}}>{DAILY_GOALS.map(n=><option key={n} value={n}>{n} {t("todayLearning.minuteUnit")}</option>)}</select></label>
    <div className="crew-today-learning-stats"><div><strong>{words}</strong><span>{t("todayLearning.words")}</span></div><div><strong>{courses}</strong><span>{t("todayLearning.lessons")}</span></div></div>
    <p className="crew-today-learning-footnote">{t("todayLearning.footnote")}</p>
   </div>
  </details>
 </section>;
 return <section className={"crew-today-learning"+(compact?" compact":"")} data-goal-reached={goalReached} aria-label={t("todayLearning.heading")}>
  <div className="crew-today-learning-top">
   <span className="crew-today-learning-heading">{t("todayLearning.heading")}</span>
   <label className="crew-today-learning-goal">{t("todayLearning.goal")}
    <select aria-label={t("todayLearning.goalAria")} value={goal}
     onChange={event=>{const next=Number(event.target.value);setGoal(next);setDailyGoalMinutes(next)}}>
     {DAILY_GOALS.map(n=><option key={n} value={n}>{n} {t("todayLearning.minuteUnit")}</option>)}
    </select>
   </label>
  </div>
  <div className="crew-today-learning-main">
   <div className="crew-today-learning-ring" style={{"--crew-progress":displayPercent+"%"} as React.CSSProperties}
    role="progressbar" aria-label={t("todayLearning.progress")}
    aria-valuenow={displayPercent} aria-valuemin={0} aria-valuemax={100}>
    <span>{displayPercent}%</span>
   </div>
   <div className="crew-today-learning-summary">
    <strong>{t("todayLearning.summary",{minutes})}</strong>
    <small>{t("todayLearning.sessions",{count:progress.sessionCount,goal})}</small>
   </div>
  </div>
  {pills}
  <div className="crew-today-learning-stats">
   <div><strong>{words}</strong><span>{t("todayLearning.words")}</span></div>
   <div><strong>{courses}</strong><span>{t("todayLearning.lessons")}</span></div>
  </div>
  {compact?<details className="crew-today-learning-info"><summary>{t("sectionHubs.learn.syncInfo",{defaultValue:"About learning records"})}</summary><p className="crew-today-learning-footnote">{t("todayLearning.footnote")}</p></details>
  :<p className="crew-today-learning-footnote">{t("todayLearning.footnote")}</p>}
 </section>;
}
