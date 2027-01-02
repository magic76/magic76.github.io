import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {Navigate,useNavigate,useParams,useSearchParams} from "react-router-dom";
import {trackLessonLanding} from "../analytics/usage";
import {Icon} from "../components/Icon";
import {fetchAccountSession} from "../lib/accountSession";
import {copyShareLink,nativeShare} from "../lib/shareTools";
import {lessons} from "./lessonLandings";
import "./lessonLanding.css";

const Recorder=lazy(()=>import("./PhraseRecording").then(m=>({default:m.PhraseRecording})));
type Lesson=typeof lessons[number];
type Step="quiz"|"reveal"|"speak"|"card";
type Access="checking"|"guest"|"member";

export default function LessonLanding(){
 const {slug}=useParams();
 const lesson=lessons.find(item=>item.slug===slug);
 return lesson?<Scene key={slug} lesson={lesson}/>:<Navigate replace to="/"/>;
}

function Scene({lesson:l}:{lesson:Lesson}){
 const [params]=useSearchParams();
 const qa=params.get("qa")==="1";
 const [step,setStep]=useState<Step>("quiz");
 const [choice,setChoice]=useState(0);
 const [access,setAccess]=useState<Access>("checking");
 useEffect(()=>{
  document.title=l.title;
  if(params.get("step")==="speak")setStep("speak");
  else if(!qa)trackLessonLanding("open",l.slug);
 },[l,params,qa]);
 useEffect(()=>{
  if(step!=="speak"||qa)return;
  let active=true;
  void fetchAccountSession({fresh:true}).then(session=>{
   if(active)setAccess(session.enabled&&session.user?.id?"member":"guest");
  }).catch(()=>{if(active)setAccess("guest")});
  return ()=>{active=false};
 },[step,qa]);
 return <LessonStage lesson={l} step={step} choice={choice} access={access} qa={qa} setStep={setStep} setChoice={setChoice}/>;
}

export function LessonStage({lesson:l,step,choice,access,qa,setStep,setChoice}:{
 lesson:Lesson;step:Step;choice:number;access:Access;qa:boolean;
 setStep:(step:Step)=>void;setChoice:(choice:number)=>void;
}){
 const navigate=useNavigate();
 const correct=choice===l.answer;
 const [message,setMessage]=useState("");
 const picture=useRef<HTMLImageElement>(null);
 const start=()=>trackLessonLanding("speak",l.slug);
 const phrase=l.prompt+" "+l.reply;
 const chunks=[{text:l.prompt.toLowerCase().replace(/\.$/,""),cue:l.meaning},...l.blocks];
 const card=[l.word+" ＝ "+l.core,...chunks.map(b=>b.text+" · "+b.cue),phrase].join("\n");
 async function save(){
  try{
   const {createShareCanvas}=await import("../lib/shareCardCanvas");
   const {canvas,ctx}=createShareCanvas("blue");
   if(picture.current?.naturalWidth)ctx.drawImage(picture.current,70,194,940,529);
   ctx.font="700 54px system-ui";
   ctx.fillText(l.word+" ＝ "+l.core,70,820,940);
   ctx.font="500 42px system-ui";
   chunks.forEach((b,i)=>ctx.fillText(b.text+"   ·   "+b.cue,70,925+i*100,940));
   const link=document.createElement("a");
   link.download="Koolo-"+l.slug+".png";link.href=canvas.toDataURL();link.click();
  }catch{setMessage("無法儲存圖片，請改用分享")}
 }
 async function share(){
  const url=location.origin+l.path+"/";
  if(await nativeShare({title:l.title,text:card,url})==="unsupported"){
   setMessage(await copyShareLink(card+"\n"+url)?"已複製收藏卡與連結":"無法複製，請改用儲存");
  }
 }
 return <main className="lesson-landing" lang="zh-Hant">
  <div className="landing-stage">
   <figure key={step}>
    <div className="landing-scene"><img ref={picture} src={l.image} alt={l.story} width="1280" height="720" fetchPriority="high"/>
     {step==="reveal"&&<span aria-hidden="true" className={correct?"landing-steam":"landing-clock"}/>}
    </div>
    {step==="reveal"&&<figcaption>
     <img className={correct?"landing-cheer":"landing-think"} alt="" width="60" height="60"
      src={correct?"/images/duck-learn/berry-celebrate.webp":"/images/duck-learn/berry-think.webp"}/>
     {l.reactions[choice]}
    </figcaption>}
   </figure>
   <section aria-live="polite">
    {step==="quiz"&&<>
     {l.hook&&<strong>{l.hook}</strong>}
     <p>{l.story.split("，")[0]}。{l.detail}</p>
     <h1 lang="en">{l.prompt}</h1>
     <strong>小鴨偷偷看向你。{l.speaker}是什麼意思？</strong>
     {l.choices.map((label,i)=><button className="landing-choice" key={label} onClick={()=>{
      setChoice(i);setStep("reveal");if(!qa)trackLessonLanding("answer",l.slug);
     }}><span>{String.fromCharCode(65+i)}</span>{label}</button>)}
    </>}
    {step==="reveal"&&<>
     <h1>{l.prompt}</h1>
     <p>{l.insight}，就是「{l.choices[l.answer]}」。</p>
     <dl>{l.blocks.map(b=><div key={b.text}><dt>{b.text}</dt><dd>{b.cue}</dd></div>)}</dl>
     <button onClick={()=>setStep("speak")}>換我幫小鴨說</button>
    </>}
    {step==="speak"&&<>
     <strong>鴨子不敢說，你幫牠唸</strong>
     <h1 lang="en">{l.prompt}<br/>{l.reply}</h1>
     <div className="landing-mic">
      <Icon name="mic"/>
      {qa?<button onClick={()=>setStep("card")}>開始說</button>:access==="member"?
       <Suspense fallback={<button disabled>準備錄音中…</button>}>
        <Recorder text={phrase} language="en" onRecordStart={start} onRecorded={()=>setStep("card")}/>
       </Suspense>:<button disabled={access==="checking"} onClick={()=>{start();navigate("/account?continue=lesson-"+l.slug)}}>{access==="checking"?"準備中…":"登入後開始說"}</button>}
     </div>
     <small>{qa?"QA 模擬，不會使用麥克風":access==="member"?"錄音只留在這台裝置，唸完請按「唸完了」。":access==="guest"?"登入後會回到這一句，再按「開始說」錄音。":"正在準備跟讀…"}</small>
    </>}
    {step==="card"&&<>
     <h1>{l.word}</h1><strong>{l.core}</strong>
     <dl>{chunks.map(b=><div key={b.text}><dt>{b.text}</dt><dd>{b.cue}</dd></div>)}</dl>
     <div className="landing-actions">
      <button className="landing-save" onClick={save}>儲存收藏卡</button>
      <button onClick={share}>分享</button>
     </div>
     {message&&<small>{message}</small>}
    </>}
   </section>
  </div>
 </main>;
}
