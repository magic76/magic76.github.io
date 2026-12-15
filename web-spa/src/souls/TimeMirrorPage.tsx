import {useState,useRef,useEffect,type FormEvent} from "react";
import {Link,useNavigate,useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {loadScript} from "../lib/runtime";
import {Icon} from "../components/Icon";
import {CUSTOM_FRIEND_KIND,type Soul} from "./soulData";
import {mirrorAge,mirrorTarget,mirrorPresent,mirrorEvidence,mirrorSystem,mirrorSelfSystem,mirrorDailyTopic,mirrorTopic,MIRROR_TOPICS,mirrorSummary,mirrorBirthTime,type MirrorEvidence,type MirrorTopic} from "./timeMirror.mjs";
import {stageTimeMirror} from "./timeMirrorSession";
import {BirthDateTimeDrawer} from "./BirthDateTimeDrawer";
import {mirrorText} from "./mirrorCopy.mjs";
import "./timeMirror.css";

export default function TimeMirrorPage(){
 const {i18n}=useTranslation(),navigate=useNavigate(),en=!i18n.language.startsWith("zh");
 const [params]=useSearchParams();
 const t=(zh:string,english:string,params?:Record<string,string>)=>mirrorText(i18n.language,zh,english,params);
 const [mode,setMode]=useState<"self"|"time">("self");
 const [savedSelf,setSavedSelf]=useState<{birthDate:string;birthTime:string;gender:string}|null>(null);
 const [topicId,setTopicId]=useState(params.get("topic")==="daily"?"daily":"");
 const [daily,setDaily]=useState<ReturnType<typeof mirrorDailyTopic>|null>(null);
 const [birthDate,setBirthDate]=useState(""),[birthTime,setBirthTime]=useState(""),[gender,setGender]=useState("");
 const [birthPicker,setBirthPicker]=useState(false);
 const [preview,setPreview]=useState<{evidence:MirrorEvidence;present:MirrorEvidence}|null>(null);
 const [question,setQuestion]=useState<MirrorTopic|null>(null);
 const [age,setAge]=useState(30),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const alive=useRef(true),starting=useRef(false),reviewHeading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(preview)reviewHeading.current?.focus()},[preview]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 useEffect(()=>{
  let active=true;
  void import("../fortune/dailyProfileSelection").then(({readDailyPreference,readDailyProfiles})=>{
   if(!active)return;
   const hash=readDailyPreference().selfHash;
   const profile=hash?readDailyProfiles().find(chart=>chart.hash===hash)?.profile:undefined;
   if(profile&&typeof profile.birthDate==="string"&&mirrorAge(profile.birthDate)!==null&&(profile.timePrecision==="unknown"||typeof profile.birthTime==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(profile.birthTime))&&(profile.gender==="0"||profile.gender==="1")){
    setSavedSelf({birthDate:profile.birthDate,birthTime:profile.timePrecision==="unknown"?"unknown":profile.birthTime||"",gender:profile.gender});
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
 const valid=Boolean(target&&mirrorBirthTime(birthTime)&&(gender==="0"||gender==="1"))&&(mode!=="self"||topicId!=="daily"||daily!==null);
 const activeTopic=question||(topicId==="daily"?daily:mirrorTopic(topicId));
 const summary=preview?mirrorSummary(preview.present,en,mode,i18n.language):null;
 const missing=[current===null?t("出生日期","Birth date"):"",!mirrorBirthTime(birthTime)?t("出生時間（或選不知道）","Birth time (or choose unknown)"):"",gender!=="0"&&gender!=="1"?t("性別","Sex"):"",mode==="time"&&!target&&current!==null?t("不同於現在的年齡","An age different from today"):"",mode==="self"&&topicId==="daily"&&!daily?t("每日一問","Daily question"):""].filter(Boolean).join(" · ");
 const updateBirthDate=(value:string)=>{setBirthDate(value);const n=mirrorAge(value);if(n!==null)setAge(Math.min(100,n+10)>n?Math.min(100,n+10):Math.max(5,n-10))};
 async function start(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!valid||!target||starting.current)return;
  starting.current=true;setBusy(true);setError("");
  try{
   if(!preview){
   if(!window.Lunar)await loadScript("https://cdn.jsdelivr.net/npm/lunar-javascript@1.7.7/lunar.min.js");
   if(!window.CrewFortuneBaZi)await loadScript("/features/fortune/bazi/calculator.js");
   if(!alive.current)return;
   const time=mirrorBirthTime(birthTime);
   if(!time)return;
   const result=window.CrewFortuneBaZi.calculate(birthDate,time,Number(gender),new Date(target.year,6,1));
   const evidence=mirrorEvidence(result,target.year);
   const present=target.year===now.getFullYear()?evidence:mirrorEvidence(window.CrewFortuneBaZi.calculate(birthDate,time,Number(gender),new Date(now.getFullYear(),6,1)),now.getFullYear());
   setPreview({evidence,present});setQuestion(null);
   return;
   }
   const evidence=preview.evidence;
   const system=(target.direction==="present"?mirrorSelfSystem(target,evidence,en,activeTopic):mirrorSystem(target,evidence,en,question))+(birthTime==="unknown"?"\nBirth time is unknown; the hour pillar is a noon estimate. Treat all hour-dependent interpretations as provisional and do not claim precision.":"");
   const id=crypto.randomUUID();
   const name=mode==="self"?t("自我之鏡","Inner Mirror"):t("{age} 歲的我","Me at {age}",{age:String(age)});
   const soul:Soul={id,name,kind:CUSTOM_FRIEND_KIND,description:(mode==="self"?t("跟命理老師聊聊自己，認識不同面向。","Talk with a BaZi teacher about different sides of yourself."):t("以八字為靈感的想像對話，並非真實記憶或預言。","An imagined conversation inspired by BaZi, not real memories or predictions."))+(birthTime==="unknown"?" "+t("時柱為推估（以正午排盤），解讀僅供參考。","Estimated hour pillar (noon); interpretation is tentative."):""),personality:"gentle",voice:gender==="1"?"Puck":"Kore",photos:[],notes:[],remember:false,subjectType:"person",createdAt:Date.now(),lastSeenAt:Date.now()};
   stageTimeMirror(soul,system);
   navigate("/friend/live?custom=1&mirror=1",{state:{timeMirrorId:id}});
  }catch{if(alive.current)setError(t("暫時無法準備對話，請確認資料後重試。","Could not prepare the conversation. Check your details and try again."));}
  finally{starting.current=false;if(alive.current)setBusy(false)}
 }
 return <section className="time-mirror">
  <Link to="/explore" className="time-mirror-back">{t("← 返回探索","← Back to Explore")}</Link>
  <header className="time-mirror-hero"><img className="mirror-hero-art" src="/assets/koolo-artwork/explore-mirror.webp" alt="" width={960} height={540} loading="lazy" decoding="async"/><div><h1>{t("自我之鏡","Inner Mirror")}</h1><p>{t("先看看自己，再開口聊聊。","Get a fresh perspective on yourself before you talk.")}</p></div></header>
  <form onSubmit={start} className="time-mirror-form" data-preview={Boolean(preview)}>
   {!preview&&<>
   <fieldset disabled={busy}><legend>{t("1. 選擇對話方式","1. Choose how to talk")}</legend>
    <div className="mirror-modes">
     <button type="button" aria-pressed={mode==="self"} onClick={()=>setMode("self")}><img className="mirror-mode-art" src="/assets/koolo-artwork/mirror-self.webp" alt="" width={960} height={540} loading="lazy" decoding="async"/><strong>{t("本命之鏡","Self reflection")}</strong><small>{t("跟命理老師聊聊自己，認識不同面向。","Talk with a BaZi teacher about different sides of yourself.")}</small></button>
     <button type="button" aria-pressed={mode==="time"} onClick={()=>setMode("time")}><img className="mirror-mode-art" src="/assets/koolo-artwork/mirror-time.webp" alt="" width={960} height={540} loading="lazy" decoding="async"/><strong>{t("時光對話","Time Mirror")}</strong><small>{t("跟過去或未來的自己聊聊。","Talk with an imagined past or future self.")}</small></button>
    </div>
   </fieldset>
   <fieldset disabled={busy}><legend>{t("2. 你的出生資料","2. Your birth details")}</legend>
    {savedSelf&&<button type="button" className="mirror-use-saved" onClick={()=>{setBirthDate(savedSelf.birthDate);setBirthTime(savedSelf.birthTime);setGender(savedSelf.gender);const n=mirrorAge(savedSelf.birthDate);if(n!==null)setAge(Math.min(100,n+10)>n?Math.min(100,n+10):Math.max(5,n-10))}}>{t("帶入已設定的本人命盤","Use my saved birth chart")}</button>}
    <p className="time-mirror-note">{t("用出生資料準備你的個人摘要。","Use your birth details to prepare your personal summary.")}</p>
    <div className="time-mirror-fields">
     <button type="button" className="mirror-birth-trigger" aria-haspopup="dialog" onClick={()=>setBirthPicker(true)}><span><small>{t("出生年月日時（國曆／當地時間）","Birth date & time (Gregorian / local)")}</small><strong>{birthDate&&birthTime?birthDate.replace(/-/g,"/")+" "+(birthTime==="unknown"?t("時間不知道","Time unknown"):birthTime):t("選擇出生年月日時","Choose date and time")}</strong></span><span aria-hidden="true">›</span></button>
     <label className="mirror-birth-native">{t("出生日期（國曆）","Birth date (Gregorian)")}<input type="date" min="1900-01-01" max={today} required value={birthDate} onChange={e=>updateBirthDate(e.target.value)}/></label>
     <div className="mirror-birth-native mirror-time-input"><label>{t("出生時間（當地時間）","Birth time (local time)")}<input type="time" required={birthTime!=="unknown"} disabled={birthTime==="unknown"} value={birthTime==="unknown"?"":birthTime} onChange={e=>setBirthTime(e.target.value)}/></label><button type="button" className="mirror-unknown" aria-pressed={birthTime==="unknown"} onClick={()=>setBirthTime(birthTime==="unknown"?"":"unknown")}>{t("不知道出生時間","I don’t know my birth time")}</button></div>
     <label>{t("性別（排盤使用）","Sex (for chart calculation)")}<select required value={gender} onChange={e=>setGender(e.target.value)}><option value="">{t("請選擇","Choose")}</option><option value="1">{t("男","Male")}</option><option value="0">{t("女","Female")}</option></select></label>
    </div>
   </fieldset>
   {mode==="time"&&<fieldset disabled={busy}><legend>{t("想見哪個年紀的自己？","Which age would you like to meet?")}</legend>
    <div className="time-mirror-age" data-direction={target?.direction||"none"}><small>{target?.direction==="past"?t("過去的我","Past self"):target?.direction==="future"?t("未來的我","Future self"):t("選擇不同於現在的年齡","Choose a different age")}</small><strong>{t("{age} 歲","Age {age}",{age:String(age)})}</strong>{target&&<span>{target.year} · {t("該年滿 {age} 歲","turning {age} that year",{age:String(age)})}</span>}</div>
    <label className="time-mirror-slider">{t("對話年齡","Conversation age")}<input type="range" min="5" max="100" value={age} onChange={e=>setAge(Number(e.target.value))}/></label>
    <div className="time-mirror-presets">{[...new Set([18,30,60,...(current===null?[]:[Math.max(5,current-10),Math.min(100,current+10)])])].filter(n=>n!==current&&n>=5&&n<=100).map(n=><button type="button" key={n} aria-pressed={age===n} onClick={()=>setAge(n)}>{t("{age} 歲","Age {age}",{age:String(n)})}</button>)}</div>
   </fieldset>}
   </>}
   {preview&&summary&&<div className="mirror-review">
    <div className="mirror-review-heading"><h2 ref={reviewHeading} tabIndex={-1}>{t("你的命盤摘要","Your chart at a glance")}</h2><button type="button" className="mirror-unknown" onClick={()=>{setPreview(null);setQuestion(null);setError("")}}>{t("修改資料","Edit details")}</button></div>
    <p className="mirror-review-mode">{mode==="self"?t("本命之鏡","Self reflection"):t("時光對話","Time Mirror")+" · "+t("{age} 歲","Age {age}",{age:String(age)})}</p>
    <article className="mirror-preview-card">
     <strong className="mirror-conclusion">{summary.conclusion}</strong>
     <div className="mirror-keywords">{summary.keywords.map(word=><span key={word}>{word}</span>)}</div>
     <p><b>{t("今年一句","This year")}</b> · {summary.year}</p>
     {birthTime==="unknown"&&<p className="mirror-estimate">{t("時柱為推估（以正午排盤），解讀僅供參考。","Estimated hour pillar (noon); interpretation is tentative.")}</p>}
     <small>{t("這是傳統命盤的反思角度，不是人格定論。","A traditional reflection lens, not a personality verdict.")}</small>
    </article>
    <fieldset disabled={busy} className="mirror-questions"><legend>{t("你可以直接問","Questions to start with")}</legend>{summary.questions.map(q=><button type="button" key={q.id} aria-pressed={question?.id===q.id} onClick={()=>{setTopicId("");setQuestion(question?.id===q.id?null:q)}}>{q.label}</button>)}</fieldset>
       {mode==="self"&&<fieldset className="mirror-topic-options" disabled={busy}><legend>{t("想聊什麼？（選填）","Choose a topic (optional)")}</legend>
    {daily&&<button type="button" className="mirror-daily" aria-pressed={!question&&topicId==="daily"} onClick={()=>{setQuestion(null);setTopicId("daily")}}><img className="mirror-daily-art" src="/assets/koolo-artwork/mirror-daily.webp" alt="" width={960} height={540} loading="lazy" decoding="async"/><small>{t("每日一問","Daily reflection")}</small><strong>{t(daily.zh,daily.en)}</strong></button>}
    <label className="mirror-topic-select">{t("其他話題","Other topics")}<select value={question?"":topicId} onChange={e=>{setQuestion(null);setTopicId(e.target.value)}}><option value="">{t("讓 AI 自然開場","Let AI start naturally")}</option>{daily&&<option value="daily">{t("每日一問","Daily reflection")}</option>}{MIRROR_TOPICS.map(topic=><option key={topic.id} value={topic.id}>{t(topic.zh,topic.en)}</option>)}</select></label>
   </fieldset>}

   </div>}
   {error&&<p role="alert">{error}</p>}
   {!valid&&<p className="time-mirror-note" role="status">{t("還需要：","Still needed: ")}{missing}</p>}
   <button className="btn time-mirror-start" disabled={!valid||busy} type="submit">{preview&&<Icon name="mic"/>}{busy?t("準備中…","Preparing…"):preview?t("開始語音對話","Start voice conversation"):t("查看我的摘要","View my summary")}</button>
   {preview&&<p className="time-mirror-note">{t("開始時需要麥克風權限，沿用現有免費語音額度或自己的 AI 金鑰。","Starting requires microphone permission and uses your existing free voice allowance or your own AI key.")}</p>}
   <p className="time-mirror-note">{t("出生資料只在本機排盤；開始後，必要的命盤符號與年齡會提供給 Gemini。八字僅供文化反思，不預測人生。角色及對話記憶不儲存。","Birth details are calculated locally; relevant chart symbols and age are sent to Gemini when you connect. BaZi is a reflection lens, not a prediction. The character and conversation memory are not saved.")}</p>
  </form>
  {birthPicker&&<BirthDateTimeDrawer en={en} locale={i18n.language} birthDate={birthDate} birthTime={birthTime} today={today} onClose={()=>setBirthPicker(false)} onConfirm={(date,time)=>{if(date!==birthDate)updateBirthDate(date);setBirthTime(time);setBirthPicker(false)}}/>}
 </section>;
}
