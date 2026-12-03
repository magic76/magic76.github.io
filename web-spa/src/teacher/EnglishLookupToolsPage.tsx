import {useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {ENGLISH_LOOKUP_GROUPS,searchEnglishLookup,questionsForEnglishLookup,type EnglishLookupGroup,type EnglishLookupItem} from "./englishLookupTools";
import {SelfStudyQuiz} from "./SelfStudyQuiz";
import {learningDeck,addDeckItem} from "./learningDeck";
import {speakLearningText} from "./learningSpeech";
import "./learningFlow.css";
import "./englishLookupTools.css";

const names:Record<EnglishLookupGroup,{zh:string;en:string}>={
 prepositions:{zh:"介系詞用法",en:"Preposition lookup"},
 mistakes:{zh:"英文常見錯誤",en:"Common English mistakes"},
 collocations:{zh:"搭配詞與句型",en:"Collocations and patterns"}
};
export function EnglishLookupToolsPage(){
 const {i18n}=useTranslation("teacher"),locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh");
 const [params,setParams]=useSearchParams();
 const group=ENGLISH_LOOKUP_GROUPS.find(id=>id===params.get("group"))||"prepositions";
 const [query,setQuery]=useState(""),[message,setMessage]=useState(""),[speechError,setSpeechError]=useState(false);
 const matched=searchEnglishLookup(group,query),questions=questionsForEnglishLookup(group);
 function choose(next:EnglishLookupGroup){const updated=new URLSearchParams(params);updated.set("group",next);setParams(updated,{replace:true});setQuery("");setMessage("");setSpeechError(false)}
 async function pronounce(english:string){setSpeechError(false);try{await speakLearningText(english,"en")}catch{setSpeechError(true)}}
 function save(item:EnglishLookupItem){
  try{
   const list=learningDeck(),exists=list.some(v=>v.originalText.trim().toLowerCase()===item.expression.toLowerCase()&&(v.language||"en")==="en");
   if(!exists&&list.length>=200){setMessage(zh?"收藏已達 200 項上限，未覆寫任何既有資料。":"Your 200 saved-item limit is reached; existing items were preserved.");return}
   if(!exists)addDeckItem({category:"phrase",originalText:item.expression,translation:item.titleZh,notes:item.ruleZh,language:"en"});
   setMessage(zh?"已加入既有收藏複習清單。":"Saved to your existing review deck.");
  }catch{setMessage(zh?"儲存失敗，仍可查閱和完成測驗。":"Saving failed; lookup and quizzes still work.")}
 }
 return <main className="crew-learning-focus crew-english-lookup">
  <Link to={group==="collocations"?"/teacher/vocabulary":"/teacher/course/grammar"} className="btn secondary small">{zh?"← 返回教材":"← Back to materials"}</Link>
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
   <label htmlFor="english-lookup-query">{zh?"搜尋英文用法或繁中說明":"Search English usage or Chinese notes"}</label>
   <input id="english-lookup-query" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={zh?"例如 since、討論、截止日":"e.g. since, discuss, deadline"} autoComplete="off"/>
   <p className="meta" role="status">{zh?`符合 ${matched.length} 個條目`:`${matched.length} curated entries`}</p>
   {matched.length?<div className="crew-english-lookup-grid">
    {matched.map(item=><article className="crew-english-lookup-card" key={item.id}>
     <h3>{zh?item.titleZh:item.expression}</h3><strong lang="en">{item.expression}</strong>
     <p>{zh?item.ruleZh:item.ruleEn}</p>
     <p lang="en">{item.exampleEn}</p><p>{item.exampleZh}</p>
     <div className="crew-english-lookup-actions">
      <button type="button" className="btn secondary small" onClick={()=>void pronounce(item.exampleEn)} aria-label={(zh?"朗讀例句 ":"Play example ")+item.expression}>{zh?"朗讀例句":"Play example"}</button>
      <button type="button" className="btn secondary small" onClick={()=>save(item)}>{zh?"收藏複習":"Save"}</button>
     </div>
    </article>)}
   </div>:<p role="status">{zh?"沒有找到固定教材，請改用其他詞彙。此工具不會猜測答案。":"No curated entry matched. Try another term; this tool does not guess."}</p>}
   {message&&<p role="status">{message}</p>}
   {speechError&&<p role="status">{zh?"裝置語音暫時無法播放，仍可閱讀與測驗。":"Device speech is unavailable. Reading and quizzes still work."}</p>}
  </section>
  <section className="crew-english-lookup-practice">
   <h2>{zh?"用法自測":"Usage quiz"}</h2>
   <p>{zh?"每類 10 題，選擇唯一正解，作答後顯示繁中解析；可重做。":"Ten original questions per tool, one correct answer each, explanations and replay."}</p>
   <SelfStudyQuiz key={group} questions={questions} locale={locale}/>
  </section>
 </main>;
}
