import {useState,useRef,useEffect,type FormEvent} from "react";
import {Link,useNavigate,useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {loadScript} from "../lib/runtime";
import {Icon} from "../components/Icon";
import {CUSTOM_FRIEND_KIND,type Soul} from "./soulData";
import {mirrorAge,mirrorTarget,mirrorPresent,mirrorEvidence,mirrorSystem,mirrorSelfSystem,mirrorDailyTopic,mirrorTopic,MIRROR_TOPICS} from "./timeMirror.mjs";
import {stageTimeMirror} from "./timeMirrorSession";
import {BirthDateTimeDrawer} from "./BirthDateTimeDrawer";
import "./timeMirror.css";

export default function TimeMirrorPage(){
 const {i18n}=useTranslation(),navigate=useNavigate(),en=!i18n.language.startsWith("zh");
 const [params]=useSearchParams();
 const t=(zh:string,english:string)=>en?english:zh;
 const [mode,setMode]=useState<"self"|"time">("self");
 const [savedSelf,setSavedSelf]=useState<{birthDate:string;birthTime:string;gender:string}|null>(null);
 const [topicId,setTopicId]=useState(params.get("topic")==="daily"?"daily":"");
 const [daily,setDaily]=useState<ReturnType<typeof mirrorDailyTopic>|null>(null);
 const [birthDate,setBirthDate]=useState(""),[birthTime,setBirthTime]=useState(""),[gender,setGender]=useState("");
 const [birthPicker,setBirthPicker]=useState(false);
 const [age,setAge]=useState(30),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const alive=useRef(true),starting=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 useEffect(()=>{
  let active=true;
  void import("../fortune/dailyProfileSelection").then(({readDailyPreference,readDailyProfiles})=>{
   if(!active)return;
   const hash=readDailyPreference().selfHash;
   const profile=hash?readDailyProfiles().find(chart=>chart.hash===hash)?.profile:undefined;
   if(profile&&profile.timePrecision!=="unknown"&&typeof profile.birthDate==="string"&&mirrorAge(profile.birthDate)!==null&&typeof profile.birthTime==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(profile.birthTime)&&(profile.gender==="0"||profile.gender==="1")){
    setSavedSelf({birthDate:profile.birthDate,birthTime:profile.birthTime,gender:profile.gender});
   }
  }).catch(()=>{});
  return()=>{active=false};
 },[]);
 useEffect(()=>{
  const refresh=()=>setDaily(mirrorDailyTopic());
  refresh();const timer=window.setInterval(refresh,60_000);
  document.addEventListener("visibilitychange",refresh);
  return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
 },[]);
 const now=new Date(),current=mirrorAge(birthDate,now),target=mode==="self"?mirrorPresent(birthDate,now):mirrorTarget(birthDate,age,now);
 const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
 const valid=Boolean(target&&/^([01]\d|2[0-3]):[0-5]\d$/.test(birthTime)&&(gender==="0"||gender==="1"))&&(mode!=="self"||topicId!=="daily"||daily!==null);
 const activeTopic=topicId==="daily"?daily:mirrorTopic(topicId);
 const updateBirthDate=(value:string)=>{setBirthDate(value);const n=mirrorAge(value);if(n!==null)setAge(Math.min(100,n+10)>n?Math.min(100,n+10):Math.max(5,n-10))};
 async function start(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!valid||!target||starting.current)return;
  starting.current=true;setBusy(true);setError("");
  try{
   if(!window.Lunar)await loadScript("https://cdn.jsdelivr.net/npm/lunar-javascript@1.7.7/lunar.min.js");
   if(!window.CrewFortuneBaZi)await loadScript("/features/fortune/bazi/calculator.js");
   if(!alive.current)return;
   const result=window.CrewFortuneBaZi.calculate(birthDate,birthTime,Number(gender),new Date(target.year,6,1));
   const evidence=mirrorEvidence(result,target.year);
   const system=target.direction==="present"?mirrorSelfSystem(target,evidence,en,activeTopic):mirrorSystem(target,evidence,en);
   const id=crypto.randomUUID();
   const name=mode==="self"?t("自我之鏡","Inner Mirror"):en?`Me at ${age}`:`${age} 歲的我`;
   const soul:Soul={id,name,kind:CUSTOM_FRIEND_KIND,description:mode==="self"?t("由八字命理老師深入解析，陪你看見自己的盲點。","A BaZi teacher explores your chart and helps you examine your blind spots."):t("以八字為靈感的想像對話，並非真實記憶或預言。","An imagined conversation inspired by BaZi, not real memories or predictions."),personality:"gentle",voice:gender==="1"?"Puck":"Kore",photos:[],notes:[],remember:false,subjectType:"person",createdAt:Date.now(),lastSeenAt:Date.now()};
   stageTimeMirror(soul,system);
   navigate("/friend/live?custom=1&mirror=1",{state:{timeMirrorId:id}});
  }catch{if(alive.current)setError(t("暫時無法準備對話，請確認資料後重試。","Could not prepare the conversation. Check your details and try again."));}
  finally{starting.current=false;if(alive.current)setBusy(false)}
 }
 return <section className="time-mirror">
  <Link to="/explore" className="time-mirror-back">{t("← 返回探索","← Back to Explore")}</Link>
  <header className="time-mirror-hero"><img className="mirror-hero-art" src="/assets/koolo-artwork/explore-mirror.webp" alt="" width={960} height={540} loading="lazy" decoding="async"/><div><h1>{t("自我之鏡","Inner Mirror")}</h1><p>{t("從你的八字出發，讓 AI 主動帶你認識自己。","Explore yourself through your BaZi chart. AI starts the conversation.")}</p></div></header>
  <form onSubmit={start} className="time-mirror-form">
   <fieldset disabled={busy}><legend>{t("1. 設定我的八字","1. Set up my BaZi chart")}</legend>
    {savedSelf&&<button type="button" className="mirror-use-saved" onClick={()=>{setBirthDate(savedSelf.birthDate);setBirthTime(savedSelf.birthTime);setGender(savedSelf.gender);const n=mirrorAge(savedSelf.birthDate);if(n!==null)setAge(Math.min(100,n+10)>n?Math.min(100,n+10):Math.max(5,n-10))}}>{t("帶入已設定的本人命盤","Use my saved birth chart")}</button>}
    <p className="time-mirror-note">{t("使用自己的出生資料，AI 才能從你的命盤開始聊。","Enter your own birth details so AI can open with your chart.")}</p>
    <div className="time-mirror-fields">
     <button type="button" className="mirror-birth-trigger" aria-haspopup="dialog" onClick={()=>setBirthPicker(true)}><span><small>{t("出生年月日時（國曆／當地時間）","Birth date & time (Gregorian / local)")}</small><strong>{birthDate&&birthTime?birthDate.replace(/-/g,"/")+" "+birthTime:t("選擇出生年月日時","Choose date and time")}</strong></span><span aria-hidden="true">›</span></button>
     <label className="mirror-birth-native">{t("出生日期（國曆）","Birth date (Gregorian)")}<input type="date" min="1900-01-01" max={today} required value={birthDate} onChange={e=>updateBirthDate(e.target.value)}/></label>
     <label className="mirror-birth-native">{t("出生時間（當地時間）","Birth time (local time)")}<input type="time" required value={birthTime} onChange={e=>setBirthTime(e.target.value)}/></label>
     <label>{t("八字排盤性別（決定大運順逆）","BaZi calculation sex (cycle direction)")}<select required value={gender} onChange={e=>setGender(e.target.value)}><option value="">{t("請選擇","Choose")}</option><option value="1">{t("男","Male")}</option><option value="0">{t("女","Female")}</option></select></label>
    </div>
   </fieldset>
   <fieldset disabled={busy}><legend>{t("2. 想和哪個自己對話？","2. Who would you like to talk to?")}</legend>
    <div className="mirror-modes">
     <button type="button" aria-pressed={mode==="self"} onClick={()=>setMode("self")}><img className="mirror-mode-art" src="/assets/koolo-artwork/mirror-self.webp" alt="" width={960} height={540} loading="lazy" decoding="async"/><strong>{t("本命之鏡","Self reflection")}</strong><small>{t("命理老師 · 從命盤認識自己","BaZi teacher · Discover yourself through your chart")}</small></button>
     <button type="button" aria-pressed={mode==="time"} onClick={()=>setMode("time")}><img className="mirror-mode-art" src="/assets/koolo-artwork/mirror-time.webp" alt="" width={960} height={540} loading="lazy" decoding="async"/><strong>{t("時光對話","Time Mirror")}</strong><small>{t("過去或未來的我","Past or future self")}</small></button>
    </div>
   </fieldset>
   {mode==="time"&&<fieldset disabled={busy}><legend>{t("想見哪個年紀的自己？","Which age would you like to meet?")}</legend>
    <div className="time-mirror-age" data-direction={target?.direction||"none"}><small>{target?.direction==="past"?t("過去的我","Past self"):target?.direction==="future"?t("未來的我","Future self"):t("選擇不同於現在的年齡","Choose a different age")}</small><strong>{en?`Age ${age}`:`${age} 歲`}</strong>{target&&<span>{target.year} · {en?`turning ${age} that year`:`該年滿 ${age} 歲`}</span>}</div>
    <label className="time-mirror-slider">{t("對話年齡","Conversation age")}<input type="range" min="5" max="100" value={age} onChange={e=>setAge(Number(e.target.value))}/></label>
    <div className="time-mirror-presets">{[...new Set([18,30,60,...(current===null?[]:[Math.max(5,current-10),Math.min(100,current+10)])])].filter(n=>n!==current&&n>=5&&n<=100).map(n=><button type="button" key={n} aria-pressed={age===n} onClick={()=>setAge(n)}>{en?`Age ${n}`:`${n} 歲`}</button>)}</div>
   </fieldset>}
   <p className="time-mirror-note">{t("出生資料只在本機排盤；開始後，必要的命盤符號與年齡會提供給 Gemini。八字僅供文化反思，不預測人生。角色及對話記憶不儲存。","Birth details are calculated locally; relevant chart symbols and age are sent to Gemini when you connect. BaZi is a reflection lens, not a prediction. The character and conversation memory are not saved.")}</p>
   {error&&<p role="alert">{error}</p>}
   <button className="btn time-mirror-start" disabled={!valid||busy} type="submit"><Icon name="mic"/>{busy?t("準備中…","Preparing…"):mode==="self"?t("讓 AI 開始與我對話","Let AI start the conversation"):en?`Talk to me at ${age}`:`與 ${age} 歲的自己對話`}</button>
   {mode==="self"&&<details className="mirror-topic-options" open={params.get("topic")==="daily"||undefined}><summary>{t("想指定話題？（選填）","Choose a topic (optional)")}</summary><fieldset disabled={busy}>
    {daily&&<button type="button" className="mirror-daily" aria-pressed={topicId==="daily"} onClick={()=>setTopicId("daily")}><img className="mirror-daily-art" src="/assets/koolo-artwork/mirror-daily.webp" alt="" width={960} height={540} loading="lazy" decoding="async"/><small>{t("每日一問","Daily reflection")}</small><strong>{en?daily.en:daily.zh}</strong></button>}
    <div className="mirror-topics">
     <button type="button" aria-pressed={topicId===""} onClick={()=>setTopicId("")}>{t("讓 AI 從命盤開始","Let AI start from my chart")}</button>
     {MIRROR_TOPICS.filter(topic=>topic.id!==daily?.id).slice(0,6).map(topic=><button key={topic.id} type="button" aria-pressed={topicId===topic.id} onClick={()=>setTopicId(topic.id)}>{en?topic.en:topic.zh}</button>)}
    </div>
   </fieldset></details>}
  </form>
  {birthPicker&&<BirthDateTimeDrawer en={en} birthDate={birthDate} birthTime={birthTime} today={today} onClose={()=>setBirthPicker(false)} onConfirm={(date,time)=>{if(date!==birthDate)updateBirthDate(date);setBirthTime(time);setBirthPicker(false)}}/>}
 </section>;
}
