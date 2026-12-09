import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {useClientReady} from "../lib/useClientReady";
import {personalMemoryEnabled,getPersonalMemoryEpoch} from "./studentMemory";
import {isEnglishPlacement,nextPlacementItem,placementOptions,placementSummary,loadCoursePlacement,storeCoursePlacement,PLACEMENT_LENGTH,type PlacementAnswer} from "./coursePlacement";
import {speakLearningText,stopLearningSpeech} from "./learningSpeech";
const labels={
 zh:{title:"AI 專屬課程",intro:"先回答幾個問題，讓老師了解你的程度，再透過對話確認。",start:"快速程度定位",again:"重新測驗",skip:"跳過測驗，直接和老師練習",unknown:"我不知道",listen:"播放音訊",audioFail:"無法播放，可跳過這題。",finish:"初步學習資料",note:"這是少量題目的觀察，不是正式程度認證。口說與發音尚未評估。",saved:"老師會在下一次一般對話參考這些結果。",unsaved:"結果未儲存；開啟個人化記憶才能提供給老師。",teacher:"和老師開始練習",cancel:"取消",grammar:"文法",vocabulary:"單字",reading:"閱讀",listening:"聽力",none:"未評估",correct:"答對"},
 cn:{title:"AI 专属课程",intro:"先回答几个问题，让老师了解你的程度，再通过对话确认。",start:"快速程度定位",again:"重新测验",skip:"跳过测验，直接和老师练习",unknown:"我不知道",listen:"播放音频",audioFail:"无法播放，可跳过这题。",finish:"初步学习资料",note:"这是少量题目的观察，不是正式程度认证。口语与发音尚未评估。",saved:"老师会在下一次普通对话参考这些结果。",unsaved:"结果未保存；开启个性化记忆才能提供给老师。",teacher:"和老师开始练习",cancel:"取消",grammar:"语法",vocabulary:"单词",reading:"阅读",listening:"听力",none:"未评估",correct:"答对"},
 en:{title:"AI personalized lessons",intro:"Answer a few questions so your tutor can understand where to begin, then confirm through conversation.",start:"Quick placement",again:"Retake placement",skip:"Skip and practice with your tutor",unknown:"I don't know",listen:"Play audio",audioFail:"Audio unavailable. You can skip this question.",finish:"Initial learning profile",note:"A small sample, not a certified level. Speaking and pronunciation have not been assessed.",saved:"Your tutor will use these results in the next regular conversation.",unsaved:"Results not saved. Personal memory must be enabled to share them with your tutor.",teacher:"Practice with your tutor",cancel:"Cancel",grammar:"Grammar",vocabulary:"Vocabulary",reading:"Reading",listening:"Listening",none:"Not assessed",correct:"correct"}
};
export function CoursePlacementCard(){
 const ready=useClientReady(),language=useTeacherStore(s=>s.targetLanguage);
 // A language change unmounts the entire in-progress test.
 return ready&&isEnglishPlacement(language)?<PlacementSession key={language} language={language}/>:null;
}
function PlacementSession({language}:{language:string}){
 const {i18n}=useTranslation(),locale=i18n.resolvedLanguage||i18n.language;
 const c=locale==="zh-CN"?labels.cn:locale.startsWith("zh")?labels.zh:labels.en;
 const [result,setResult]=useState(()=>loadCoursePlacement(language,personalMemoryEnabled()));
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
   setSaved(storeCoursePlacement(language,next,personalMemoryEnabled()&&getPersonalMemoryEpoch()===epoch));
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
   <button className="btn primary" type="button" onClick={start}>{result?c.again:c.start}</button>
   <Link className="btn secondary" to="/teacher/live?intent=continue">{result?c.teacher:c.skip}</Link>
  </>}
 </section>
}
