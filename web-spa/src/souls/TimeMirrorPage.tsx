import {useState,useRef,useEffect,type FormEvent} from "react";
import {Link,useNavigate,useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {loadScript} from "../lib/runtime";
import {Icon} from "../components/Icon";
import {CUSTOM_FRIEND_KIND,type Soul} from "./soulData";
import {mirrorAge,mirrorTarget,mirrorPresent,mirrorEvidence,mirrorSystem,mirrorSelfSystem,mirrorDailyTopic,mirrorTopic,MIRROR_TOPICS} from "./timeMirror.mjs";
import {stageTimeMirror} from "./timeMirrorSession";
import "./timeMirror.css";

export default function TimeMirrorPage(){
 const {i18n}=useTranslation(),navigate=useNavigate(),en=!i18n.language.startsWith("zh");
 const [params]=useSearchParams();
 const t=(zh:string,english:string)=>en?english:zh;
 const [mode,setMode]=useState<"self"|"time">("self"),[useChart,setUseChart]=useState(false);
 const [topicId,setTopicId]=useState(params.get("topic")==="daily"?"daily":"");
 const [daily,setDaily]=useState<ReturnType<typeof mirrorDailyTopic>|null>(null);
 const [birthDate,setBirthDate]=useState(""),[birthTime,setBirthTime]=useState(""),[gender,setGender]=useState("");
 const [age,setAge]=useState(30),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const alive=useRef(true),starting=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 useEffect(()=>{
  const refresh=()=>setDaily(mirrorDailyTopic());
  refresh();const timer=window.setInterval(refresh,60_000);
  document.addEventListener("visibilitychange",refresh);
  return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
 },[]);
 const now=new Date(),current=mirrorAge(birthDate,now),target=mode==="self"?mirrorPresent(birthDate,now):mirrorTarget(birthDate,age,now);
 const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
 const chartRequired=mode==="time"||useChart;
 const valid=(!chartRequired||Boolean(target&&/^([01]\d|2[0-3]):[0-5]\d$/.test(birthTime)&&(gender==="0"||gender==="1")))&&(topicId!=="daily"||daily!==null);
 const activeTopic=topicId==="daily"?daily:mirrorTopic(topicId);
 async function start(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!valid||starting.current)return;
  starting.current=true;setBusy(true);setError("");
  try{
   let evidence:ReturnType<typeof mirrorEvidence>|null=null;
   if(chartRequired&&target){
    if(!window.Lunar)await loadScript("https://cdn.jsdelivr.net/npm/lunar-javascript@1.7.7/lunar.min.js");
    if(!window.CrewFortuneBaZi)await loadScript("/features/fortune/bazi/calculator.js");
    if(!alive.current)return;
    const result=window.CrewFortuneBaZi.calculate(birthDate,birthTime,Number(gender),new Date(target.year,6,1));
    evidence=mirrorEvidence(result,target.year);
   }
   if(!alive.current)return;
   const system=mode==="self"?mirrorSelfSystem(useChart?target:null,evidence,en,activeTopic):target&&target.direction!=="present"&&evidence?mirrorSystem(target,evidence,en):null;
   if(!system)throw Error("Missing chart");
   const id=crypto.randomUUID();
   const name=mode==="self"?t("自我之鏡","Inner Mirror"):en?`Me at ${age}`:`${age} 歲的我`;
   const soul:Soul={id,name,kind:CUSTOM_FRIEND_KIND,description:mode==="self"?t("不盲目附和，陪你釐清想法與選擇。","Reflect on your thoughts and choices without automatic agreement."):t("以八字為靈感的想像對話，並非真實記憶或預言。","An imagined conversation inspired by BaZi, not real memories or predictions."),personality:"gentle",voice:gender==="1"&&chartRequired?"Puck":"Kore",photos:[],notes:[],remember:false,subjectType:"person",createdAt:Date.now(),lastSeenAt:Date.now()};
   stageTimeMirror(soul,system);
   navigate("/friend/live?custom=1&mirror=1",{state:{timeMirrorId:id}});
  }catch{if(alive.current)setError(t("暫時無法準備對話，請確認資料後重試。","Could not prepare the conversation. Check your details and try again."));}
  finally{starting.current=false;if(alive.current)setBusy(false)}
 }
 return <section className="time-mirror">
  <Link to="/explore" className="time-mirror-back">{t("← 返回探索","← Back to Explore")}</Link>
  <header className="time-mirror-hero"><Icon name="sparkles"/><small>INNER MIRROR</small><h1>{t("自我之鏡","Inner Mirror")}</h1><p>{t("有些答案，需要與自己對話才能找到。","Some answers begin with a conversation with yourself.")}</p></header>
  <form onSubmit={start} className="time-mirror-form">
   <fieldset disabled={busy}><legend>{t("今天想遇見哪個自己？","Which self would you like to meet?")}</legend>
    <div className="mirror-modes">
     <button type="button" aria-pressed={mode==="self"} onClick={()=>setMode("self")}><Icon name="profile"/><strong>{t("本命之鏡","Self reflection")}</strong><small>{t("現在的我 · 釐清想法與選擇","Present self · Thoughts and choices")}</small></button>
     <button type="button" aria-pressed={mode==="time"} onClick={()=>setMode("time")}><Icon name="history"/><strong>{t("時光對話","Time Mirror")}</strong><small>{t("過去或未來的我","Past or future self")}</small></button>
    </div>
   </fieldset>
   {mode==="self"&&<fieldset disabled={busy}><legend>{t("從一個問題開始","Start with a question")}</legend>
    {daily&&<button type="button" className="mirror-daily" aria-pressed={topicId==="daily"} onClick={()=>setTopicId("daily")}><small>{t("每日一問","Daily reflection")}</small><strong>{en?daily.en:daily.zh}</strong></button>}
    <div className="mirror-topics">
     <button type="button" aria-pressed={topicId===""} onClick={()=>setTopicId("")}>{t("我想自由聊聊","Talk about anything")}</button>
     {MIRROR_TOPICS.filter(topic=>topic.id!==daily?.id).slice(0,6).map(topic=><button key={topic.id} type="button" aria-pressed={topicId===topic.id} onClick={()=>setTopicId(topic.id)}>{en?topic.en:topic.zh}</button>)}
    </div>
    <label className="mirror-chart-toggle"><input type="checkbox" checked={useChart} onChange={e=>setUseChart(e.target.checked)}/><span><strong>{t("加入八字命理視角","Include a BaZi perspective")}</strong><small>{t("選填 · 以本命、大運與流年作為反思素材","Optional · Use chart symbols as reflection lenses")}</small></span></label>
   </fieldset>}
   {chartRequired&&<fieldset disabled={busy}><legend>{t("你的出生資料","Your birth details")}</legend>
    <div className="time-mirror-fields">
     <label>{t("出生日期（國曆）","Birth date (Gregorian)")}<input type="date" min="1900-01-01" max={today} required value={birthDate} onChange={e=>{setBirthDate(e.target.value);const n=mirrorAge(e.target.value);if(n!==null)setAge(Math.min(100,n+10)>n?Math.min(100,n+10):Math.max(5,n-10))}}/></label>
     <label>{t("出生時間（當地時間）","Birth time (local time)")}<input type="time" required value={birthTime} onChange={e=>setBirthTime(e.target.value)}/></label>
     <label>{t("八字排盤性別（決定大運順逆）","BaZi calculation sex (cycle direction)")}<select required value={gender} onChange={e=>setGender(e.target.value)}><option value="">{t("請選擇","Choose")}</option><option value="1">{t("男","Male")}</option><option value="0">{t("女","Female")}</option></select></label>
    </div>
   </fieldset>}
   {mode==="time"&&<fieldset disabled={busy}><legend>{t("想見哪個年紀的自己？","Which age would you like to meet?")}</legend>
    <div className="time-mirror-age" data-direction={target?.direction||"none"}><small>{target?.direction==="past"?t("過去的我","Past self"):target?.direction==="future"?t("未來的我","Future self"):t("選擇不同於現在的年齡","Choose a different age")}</small><strong>{en?`Age ${age}`:`${age} 歲`}</strong>{target&&<span>{target.year} · {en?`turning ${age} that year`:`該年滿 ${age} 歲`}</span>}</div>
    <label className="time-mirror-slider">{t("對話年齡","Conversation age")}<input type="range" min="5" max="100" value={age} onChange={e=>setAge(Number(e.target.value))}/></label>
    <div className="time-mirror-presets">{[...new Set([18,30,60,...(current===null?[]:[Math.max(5,current-10),Math.min(100,current+10)])])].filter(n=>n!==current&&n>=5&&n<=100).map(n=><button type="button" key={n} aria-pressed={age===n} onClick={()=>setAge(n)}>{en?`Age ${n}`:`${n} 歲`}</button>)}</div>
   </fieldset>}
   <p className="time-mirror-note">{chartRequired?t("八字僅供文化反思，不預測真實人生。出生資料在本機排盤；開始對話後，年齡與必要命盤符號會提供給 Gemini。","BaZi is a symbolic reflection tool, not a prediction. Birth details are calculated locally; the selected age and relevant chart symbols are sent to Gemini when you connect."):t("不需要出生資料。AI 提供思考角度，不代表它知道你的真實想法。","No birth details needed. AI offers perspectives, not access to your actual thoughts.")} {t("角色不加入朋友清單，也不儲存對話記憶。","The character and conversation memory are not saved to your friends list.")}</p>
   {error&&<p role="alert">{error}</p>}
   <button className="btn time-mirror-start" disabled={!valid||busy} type="submit"><Icon name="mic"/>{busy?t("準備中…","Preparing…"):mode==="self"?t("開始與自己對話","Start self reflection"):en?`Talk to me at ${age}`:`與 ${age} 歲的自己對話`}</button>
  </form>
 </section>;
}
