import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {personalMemoryEnabled,getPersonalMemoryEpoch} from "./studentMemory";
import {isEnglishPlacement,nextPlacementItem,placementOptions,placementSummary,loadCoursePlacement,storeCoursePlacement,PLACEMENT_LENGTH,type PlacementAnswer} from "./coursePlacement";
import {speakLearningText,stopLearningSpeech} from "./learningSpeech";
import {loadEnglishAssessment} from "./englishAssessmentResult";
import {coursePlacementStorageKey} from "./speakingLevelMemory";
import {EnglishAssessmentSummary} from "./EnglishAssessmentSummary";
import {useAssessmentAccount} from "./useAssessmentAccount";
const labels={
 zh:{title:"AI 專屬課程",intro:"先回答幾個問題，讓老師了解你的程度，再透過對話確認。",start:"快速程度定位",again:"重新測驗",skip:"跳過測驗，直接進行 AI 程度評估",unknown:"我不知道",listen:"播放音訊",audioFail:"無法播放，可跳過這題。",finish:"初步學習資料",note:"這是少量題目的觀察，不是正式程度認證。口說與發音尚未評估。",saved:"下一步：進行 5 分鐘全英文訪談，取得 AI 程度評估。",unsaved:"結果未儲存；開啟個人化記憶才能提供給老師。",teacher:"與 AI 老師完成程度評估",cancel:"取消",grammar:"文法",vocabulary:"單字",reading:"閱讀",listening:"聽力",none:"未評估",correct:"答對"},
 cn:{title:"AI 专属课程",intro:"先回答几个问题，让老师了解你的程度，再通过对话确认。",start:"快速程度定位",again:"重新测验",skip:"跳过测验，直接进行 AI 程度评估",unknown:"我不知道",listen:"播放音频",audioFail:"无法播放，可跳过这题。",finish:"初步学习资料",note:"这是少量题目的观察，不是正式程度认证。口语与发音尚未评估。",saved:"下一步：进行 5 分钟全英文访谈，取得 AI 程度评估。",unsaved:"结果未保存；开启个性化记忆才能提供给老师。",teacher:"与 AI 老师完成程度评估",cancel:"取消",grammar:"语法",vocabulary:"单词",reading:"阅读",listening:"听力",none:"未评估",correct:"答对"},
 en:{title:"AI personalized lessons",intro:"Answer a few questions so your tutor can understand where to begin, then confirm through conversation.",start:"Quick placement",again:"Retake placement",skip:"Skip quiz and start AI assessment",unknown:"I don't know",listen:"Play audio",audioFail:"Audio unavailable. You can skip this question.",finish:"Initial learning profile",note:"A small sample, not a certified level. Speaking and pronunciation have not been assessed.",saved:"Next: complete a five-minute English interview for your AI assessment.",unsaved:"Results not saved. Personal memory must be enabled to share them with your tutor.",teacher:"Complete AI speaking assessment",cancel:"Cancel",grammar:"Grammar",vocabulary:"Vocabulary",reading:"Reading",listening:"Listening",none:"Not assessed",correct:"correct"}
};
export function CoursePlacementCard(){
 const ready=useClientReady(),language=useTeacherStore(s=>s.targetLanguage);
 // A language change unmounts the entire in-progress test.
 return ready&&isEnglishPlacement(language)?<MemberPlacement language={language}/>:null;
}
function MemberPlacement({language}:{language:string}){
 const {loading,account,failed}=useAssessmentAccount();
 const {i18n}=useTranslation();const locale=i18n.resolvedLanguage||i18n.language;
 if(loading)return null;
 if(account?.user)return <PlacementSession key={account.user.id+":"+language} language={language}/>;
 const zh=locale.startsWith("zh"),cn=locale==="zh-CN";
 return <section className="section panel"><h2>{cn?labels.cn.title:zh?labels.zh.title:labels.en.title}</h2><p>{failed?(cn?"无法验证会员，请重试。":zh?"無法驗證會員，請重試。":"Unable to verify membership. Please try again."):(cn?"登录后开始专属程度评估。":zh?"登入後開始專屬程度評估。":"Sign in to start your personalized assessment.")}</p><Link className="btn primary" to="/account?returnTo=%2Flearn">{cn?"登录":zh?"登入":"Sign in"}</Link></section>;
}
function PlacementSession({language}:{language:string}){
 const {i18n}=useTranslation(),locale=i18n.resolvedLanguage||i18n.language;
 const c=locale==="zh-CN"?labels.cn:locale.startsWith("zh")?labels.zh:labels.en;
 const [result,setResult]=useState(()=>loadCoursePlacement(language,personalMemoryEnabled()));
 const [assessment,setAssessment]=useState(()=>loadEnglishAssessment(personalMemoryEnabled()));
 const [active,setActive]=useState(false),[history,setHistory]=useState<PlacementAnswer[]>([]);
 const [seed,setSeed]=useState(0),[epoch,setEpoch]=useState(0),[saved,setSaved]=useState(Boolean(result));
 const [playing,setPlaying]=useState(false),[heard,setHeard]=useState(false),[audioError,setAudioError]=useState(false);
 const q=active?nextPlacementItem(history,seed):null;
 useEffect(()=>()=>stopLearningSpeech(),[]);
 function start(){stopLearningSpeech();setHistory([]);setSeed(Math.floor(Math.random()*10000));setEpoch(getPersonalMemoryEpoch());setHeard(false);setPlaying(false);setAudioError(false);setActive(true)}
 function respond(answer:number|null){
  if(!q||playing||answer!==null&&q.skill==="listening"&&!heard)return;
  stopLearningSpeech();
  const next=[...history,{id:q.id,answer}];setHistory(next);setHeard(false);setAudioError(false);
  if(next.length===PLACEMENT_LENGTH){
   const persisted=storeCoursePlacement(language,next,personalMemoryEnabled()&&getPersonalMemoryEpoch()===epoch);setSaved(persisted);
   if(persisted){try{localStorage.removeItem(coursePlacementStorageKey(language)+"_assessment")}catch{}setAssessment(null)}
   setResult(next);setActive(false);
  }
 }
 async function play(){
  if(!q?.passage||playing)return;
  setPlaying(true);setAudioError(false);
  try{await speakLearningText(q.passage,"en");setHeard(true)}catch{setAudioError(true)}finally{setPlaying(false)}
 }
 return <section className="section panel" aria-label={c.title} style={{display:"grid",gap:12}}>
  <h2>{c.title}</h2>
  {q?<><p className="meta" role="status">{history.length+1} / {PLACEMENT_LENGTH} · {c[q.skill]}</p>
   {q.skill==="reading"&&<p lang="en">{q.passage}</p>}
   {q.skill==="listening"&&<><button className="btn secondary" type="button" disabled={playing} onClick={()=>void play()}>{c.listen}</button>{audioError&&<p role="status">{c.audioFail}</p>}</>}
   <h3 lang="en">{q.prompt}</h3>
   <div style={{display:"grid",gap:8}}>{placementOptions(q).map(option=><button key={option.index} type="button" lang="en" className="btn secondary" style={{whiteSpace:"normal",textAlign:"left",justifyContent:"flex-start",minHeight:44}} disabled={playing||q.skill==="listening"&&!heard} onClick={()=>respond(option.index)}>{option.label}</button>)}</div>
   <button className="btn secondary small" type="button" disabled={playing} onClick={()=>respond(null)}>{c.unknown}</button>
   <button className="btn secondary small" type="button" disabled={playing} onClick={()=>setActive(false)}>{c.cancel}</button>
  </>:<>{result?<><h3>{c.finish}</h3><div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>{placementSummary(result).map(s=><div key={s.skill}><strong>{c[s.skill]}</strong><p className="meta">{s.attempted?s.correct+" / "+s.attempted+" "+c.correct:c.none}</p></div>)}</div><p className="meta">{c.note}</p><p className="meta" role="status">{saved?c.saved:c.unsaved}</p></>:<p>{c.intro}</p>}
   {assessment&&<EnglishAssessmentSummary result={assessment}/>}
   {result?<><Link className="btn primary" to="/teacher/live?intent=assessment">{assessment?(locale.startsWith("zh")?"重新進行 AI 程度評估":"Retake AI assessment"):c.teacher}</Link><button className="btn secondary" type="button" onClick={start}>{c.again}</button></>:<><button className="btn primary" type="button" onClick={start}>{c.start}</button><Link className="btn secondary" to="/teacher/live?intent=assessment">{c.skip}</Link></>}
  </>}
 </section>
}
