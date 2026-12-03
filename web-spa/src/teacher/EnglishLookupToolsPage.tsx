import {useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {ENGLISH_LOOKUP_GROUPS,searchEnglishLookup,type EnglishLookupGroup} from "./englishLookupTools";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {StudyTeacherFollowUp} from "./StudyTeacherFollowUp";
import {SaveStudyItem} from "./LearningStudyNav";
import {speakLearningText} from "./learningSpeech";
import "./learningFlow.css";
import "./englishLookupTools.css";

const names:Record<EnglishLookupGroup,{zh:string;en:string}>={
 prepositions:{zh:"介系詞用法",en:"Preposition lookup"},
 mistakes:{zh:"英文常見錯誤",en:"Common English mistakes"},
 collocations:{zh:"搭配詞",en:"Collocations"},
 "phrasal-verbs":{zh:"片語動詞",en:"Phrasal verbs"},
 "spoken-patterns":{zh:"萬用口說句型",en:"Spoken patterns"}
};
export function EnglishLookupToolsPage(){
 const {i18n}=useTranslation("teacher"),locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh");
 const [params,setParams]=useSearchParams();
 const group=ENGLISH_LOOKUP_GROUPS.find(id=>id===params.get("group"))||"prepositions";
 const [query,setQuery]=useState(""),[speechError,setSpeechError]=useState(false),[page,setPage]=useState(0);
 const matched=searchEnglishLookup(group,query),pageCount=Math.max(1,Math.ceil(matched.length/10)),currentPage=Math.min(page,pageCount-1);
 const visible=matched.slice(currentPage*10,(currentPage+1)*10),questions=visible.map(item=>item.question);
 const quizKey=questions.map(item=>item.id).join("|");
 function choose(next:EnglishLookupGroup){const updated=new URLSearchParams(params);updated.set("group",next);setParams(updated,{replace:true});setQuery("");setPage(0);setSpeechError(false)}
 async function pronounce(english:string){setSpeechError(false);try{await speakLearningText(english,"en")}catch{setSpeechError(true)}}
 return <main className="crew-learning-focus crew-english-lookup">
  <Link to={group!=="prepositions"&&group!=="mistakes"?"/teacher/vocabulary":"/teacher/course/grammar"} className="btn secondary small">{zh?"← 返回教材":"← Back to materials"}</Link>
  <header className="crew-learning-page-heading">
   <span className="kicker">A1–B2 · {zh?"英文參考工具":"English reference tools"}</span>
   <h1>{zh?"英文用法參考":"English usage reference"}</h1>
   <p>{zh?"查詢已審校的英文用法與例句，不支援任意文字翻譯或文法檢查。":"Search curated English lessons and examples. This is not a free-text translator or grammar checker."}</p>
  </header>
  <div className="crew-english-lookup-tabs" role="group" aria-label={zh?"查詢工具":"Lookup tool"}>
   {ENGLISH_LOOKUP_GROUPS.map(id=><button key={id} type="button" className="btn secondary small" aria-pressed={group===id} onClick={()=>choose(id)}>{zh?names[id].zh:names[id].en}</button>)}
  </div>
  <section>
   <h2>{zh?names[group].zh:names[group].en}</h2>
   <StudyTeacherFollowUp key={group} topic={names[group].en} locale={locale} compact/>
   <label htmlFor="english-lookup-query">{zh?"搜尋英文用法或繁中說明":"Search English usage or Chinese notes"}</label>
   <input id="english-lookup-query" type="search" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}} placeholder={zh?"例如 since、討論、截止日":"e.g. since, discuss, deadline"} autoComplete="off"/>
   <p className="meta" role="status">{zh?`符合 ${matched.length} 個條目`:`${matched.length} curated entries`}</p>
   {matched.length?<div className="crew-english-lookup-grid">
    {visible.map(item=><article className="crew-english-lookup-card" key={item.id}>
     <h3>{zh?item.titleZh:item.expression}</h3><strong lang="en">{item.expression}</strong>
     <p>{zh?item.ruleZh:item.ruleEn}</p>
     <p lang="en">{item.exampleEn}</p><p>{item.exampleZh}</p>
     <div className="crew-english-lookup-actions">
      <button type="button" className="btn secondary small" onClick={()=>void pronounce(item.exampleEn)} aria-label={(zh?"朗讀例句 ":"Play example ")+item.expression}>{zh?"朗讀例句":"Play example"}</button>
      <SaveStudyItem text={item.expression} translation={item.titleZh} notes={item.ruleZh} language="en" category="phrase"/>
     </div>
    </article>)}
   </div>:<p role="status">{zh?"沒有找到固定教材，請改用其他詞彙。此工具不會猜測答案。":"No curated entry matched. Try another term; this tool does not guess."}</p>}
   {pageCount>1&&<nav className="actions" aria-label={zh?"教材分頁":"Material pages"}><button type="button" className="btn secondary small" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>{zh?"上一組":"Previous set"}</button><span className="meta" aria-live="polite">{currentPage+1} / {pageCount}</span><button type="button" className="btn secondary small" disabled={currentPage===pageCount-1} onClick={()=>setPage(currentPage+1)}>{zh?"下一組":"Next set"}</button></nav>}
   {speechError&&<p role="status">{zh?"裝置語音暫時無法播放，仍可閱讀與測驗。":"Device speech is unavailable. Reading and quizzes still work."}</p>}
  </section>
  {questions.length>0&&<section className="crew-english-lookup-practice">
   <h2>{zh?"用法自測":"Usage quiz"}</h2>
   <p>{zh?"練習目前這組教材，作答後顯示解析；可重做。":"Practice the current set with explanations and replay."}</p>
   <SelfStudyQuiz key={quizKey} questions={questions} locale={locale} teacherTopic={names[group].en}/>
  </section>}
 </main>;
}
