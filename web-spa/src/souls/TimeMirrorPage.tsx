import {useState,useRef,useEffect,type FormEvent} from "react";
import {Link,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {loadScript} from "../lib/runtime";
import {Icon} from "../components/Icon";
import {CUSTOM_FRIEND_KIND,type Soul} from "./soulData";
import {mirrorAge,mirrorTarget,mirrorEvidence,mirrorSystem} from "./timeMirror.mjs";
import {stageTimeMirror} from "./timeMirrorSession";
import "./timeMirror.css";

export default function TimeMirrorPage(){
 const {i18n}=useTranslation(),navigate=useNavigate(),en=!i18n.language.startsWith("zh");
 const t=(zh:string,english:string)=>en?english:zh;
 const [birthDate,setBirthDate]=useState(""),[birthTime,setBirthTime]=useState(""),[gender,setGender]=useState("");
 const [age,setAge]=useState(30),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const alive=useRef(true),starting=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 const now=new Date(),current=mirrorAge(birthDate,now),target=mirrorTarget(birthDate,age,now);
 const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
 const valid=Boolean(target&&/^([01]\d|2[0-3]):[0-5]\d$/.test(birthTime)&&(gender==="0"||gender==="1"));
 async function start(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!valid||!target||starting.current)return;
  starting.current=true;setBusy(true);setError("");
  try{
   if(!window.Lunar)await loadScript("https://cdn.jsdelivr.net/npm/lunar-javascript@1.7.7/lunar.min.js");
   if(!window.CrewFortuneBaZi)await loadScript("/features/fortune/bazi/calculator.js");
   if(!alive.current)return;
   // The existing calculator returns annual rows around its reference year.
   const result=window.CrewFortuneBaZi.calculate(birthDate,birthTime,Number(gender),new Date(target.year,6,1));
   const evidence=mirrorEvidence(result,target.year),id=crypto.randomUUID();
   const name=en?`Me at ${target.age}`:`${target.age} 歲的我`;
   const soul:Soul={id,name,kind:CUSTOM_FRIEND_KIND,description:t("以八字為靈感的想像對話，並非真實記憶或預言。","An imagined conversation inspired by BaZi, not real memories or predictions."),personality:"gentle",voice:gender==="1"?"Puck":"Kore",photos:[],notes:[],remember:false,subjectType:"person",createdAt:Date.now(),lastSeenAt:Date.now()};
   stageTimeMirror(soul,mirrorSystem(target,evidence,en));
   navigate("/friend/live?custom=1&mirror=1",{state:{timeMirrorId:id}});
  }catch{if(alive.current)setError(t("暫時無法排盤，請確認資料後重試。","Could not calculate the chart. Check your details and try again."));}
  finally{starting.current=false;if(alive.current)setBusy(false)}
 }
 return <section className="time-mirror">
  <Link to="/explore" className="time-mirror-back">{t("← 返回探索","← Back to Explore")}</Link>
  <header className="time-mirror-hero"><Icon name="history"/><small>TIME MIRROR</small><h1>{t("時光對話","Time Mirror")}</h1><p>{t("如果能與另一個年紀的自己說話，你最想問什麼？","What would you ask yourself at another age?")}</p></header>
  <form onSubmit={start} className="time-mirror-form">
   <fieldset disabled={busy}><legend>{t("你的出生資料","Your birth details")}</legend>
    <div className="time-mirror-fields">
     <label>{t("出生日期（國曆）","Birth date (Gregorian)")}<input type="date" min="1900-01-01" max={today} required value={birthDate} onChange={e=>{setBirthDate(e.target.value);const n=mirrorAge(e.target.value);if(n!==null)setAge(Math.min(100,n+10)>n?Math.min(100,n+10):Math.max(5,n-10))}}/></label>
     <label>{t("出生時間（當地時間）","Birth time (local time)")}<input type="time" required value={birthTime} onChange={e=>setBirthTime(e.target.value)}/></label>
     <label>{t("八字排盤性別（決定大運順逆）","BaZi calculation sex (cycle direction)")}<select required value={gender} onChange={e=>setGender(e.target.value)}><option value="">{t("請選擇","Choose")}</option><option value="1">{t("男","Male")}</option><option value="0">{t("女","Female")}</option></select></label>
    </div>
   </fieldset>
   <fieldset disabled={busy}><legend>{t("想見哪個年紀的自己？","Which age would you like to meet?")}</legend>
    <div className="time-mirror-age" data-direction={target?.direction||"none"}><small>{target?.direction==="past"?t("過去的我","Past self"):target?.direction==="future"?t("未來的我","Future self"):t("選擇不同於現在的年齡","Choose a different age")}</small><strong>{en?`Age ${age}`:`${age} 歲`}</strong>{target&&<span>{target.year} · {en?`turning ${age} that year`:`該年滿 ${age} 歲`}</span>}</div>
    <label className="time-mirror-slider">{t("對話年齡","Conversation age")}<input type="range" min="5" max="100" value={age} onChange={e=>setAge(Number(e.target.value))}/></label>
    <div className="time-mirror-presets">{[...new Set([18,30,60,...(current===null?[]:[Math.max(5,current-10),Math.min(100,current+10)])])].filter(n=>n!==current&&n>=5&&n<=100).map(n=><button type="button" key={n} aria-pressed={age===n} onClick={()=>setAge(n)}>{en?`Age ${n}`:`${n} 歲`}</button>)}</div>
   </fieldset>
   <p className="time-mirror-note">{t("以八字作為想像與自我反思的素材，不預測真實人生。出生資料僅在本機排盤；開始對話後，年齡與必要的命盤符號會提供給 Gemini。這次角色不加入朋友清單，也不儲存對話記憶。","BaZi is a symbolic reflection tool, not a prediction. Birth details are calculated locally; the selected age and relevant chart symbols are sent to Gemini when you connect. This character and conversation memory are not saved to your friends list.")}</p>
   {error&&<p role="alert">{error}</p>}
   <button className="btn time-mirror-start" disabled={!valid||busy} type="submit"><Icon name="mic"/>{busy?t("準備中…","Preparing…"):en?`Talk to me at ${age}`:`與 ${age} 歲的自己對話`}</button>
  </form>
 </section>;
}
