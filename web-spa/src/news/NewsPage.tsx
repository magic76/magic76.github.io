import {StudyRegionHelp} from "../teacher/StudyRegionHelp";
import {useEffect,useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {loadNews,NEWS_LEVELS,type NewsEdition,type NewsLevel} from "./newsData";
import {newsCopy} from "./newsCopy";
import {DailySkillsPanel} from "./DailySkillsPanel";
import {learningLanguageCode} from "../teacher/learningLanguages";
import "./news.css";

export default function NewsPage(){
 const {i18n}=useTranslation(),locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh"),copy=newsCopy(locale);
 const label=(a:string,b:string)=>zh?a:b;
 const [params,setParams]=useSearchParams();
 const level:NewsLevel=NEWS_LEVELS.find(l=>l===params.get("level"))||"A2";
 const [edition,setEdition]=useState<NewsEdition|null>(null),[error,setError]=useState(false),[retry,setRetry]=useState(0),[translated,setTranslated]=useState(false);
 const target=useTeacherStore(s=>s.targetLanguage),setTarget=useTeacherStore(s=>s.setTargetLanguage);
 const language=learningLanguageCode(target)||"",newsView=params.has("article")||params.get("view")==="news"||params.has("level");
 useEffect(()=>{if(!newsView)return;const ctrl=new AbortController();setError(false);loadNews(ctrl.signal).then(d=>{if(!ctrl.signal.aborted)setEdition(d)}).catch(()=>{if(!ctrl.signal.aborted)setError(true)});return()=>ctrl.abort()},[retry,newsView]);
 const article=edition?.articles.find(a=>a.id===params.get("article")),lesson=article?.levels[level];
 function select(id?:string,l=level){setTranslated(false);setParams(id?{article:id,level:l}:{view:"news",level:l})}
 return <main className="crew-learning-focus koolo-news">
  <Link to="/learn" className="btn secondary small">{label("返回學習","Back to Learn")}</Link>
  <header><span className="kicker">KOOLO DAILY · {language.toUpperCase()}</span><h1>{copy.title}</h1><p>{copy.intro}</p></header>
  <nav className="koolo-news-levels koolo-daily-tabs" aria-label={label("教材類型","Material type")}><Link className={"btn "+(!newsView?"primary":"secondary")} to="/news" aria-current={!newsView?"page":undefined}>{label("每日技巧","Daily skills")}</Link>{language==="en"&&<Link className={"btn "+(newsView?"primary":"secondary")} to="/news?view=news" aria-current={newsView?"page":undefined}>{label("新聞閱讀","News reading")}</Link>}</nav>
  {!newsView?<DailySkillsPanel language={language} tip={params.get("tip")} zh={zh}/>:language!=="en"?<p>{label("新聞閱讀目前提供英文教材。","News reading is currently available for English.")} <button className="btn secondary small" onClick={()=>setTarget("英文")}>{label("切換學習語言為英文","Switch learning language to English")}</button></p>:<>
  <div className="koolo-news-levels" aria-label={label("英文程度","English level")}>{NEWS_LEVELS.map(l=><button key={l} type="button" className={"btn small "+(level===l?"primary":"secondary")} aria-pressed={level===l} onClick={()=>select(article?.id,l)}>{l}</button>)}</div>
  {error?<p role="alert">{label("新聞暫時無法載入。","News is temporarily unavailable.")} <button className="btn secondary small" onClick={()=>setRetry(x=>x+1)}>{label("重試","Retry")}</button></p>:!edition?<p role="status">{label("載入新聞…","Loading news…")}</p>:<>
   <p className="meta">{label("教材發布日期","Edition date")} · {edition.date}</p>
   {article&&lesson?<article className="koolo-news-article">
  <StudyRegionHelp/>
    <button className="btn secondary small" onClick={()=>select()}>{label("所有新聞","All news")}</button>
    <h2 lang="en">{lesson.title}</h2>{zh&&<p>{lesson.titleZh}</p>}
    <p className="meta">{article.source} · {article.publishedAt.slice(0,10)} · <a href={article.url} target="_blank" rel="noopener noreferrer">{label("原始來源","Original source")}</a></p>
    <p className="koolo-news-text" lang="en">{lesson.text}</p>
    <button className="btn secondary small" aria-expanded={translated} onClick={()=>setTranslated(x=>!x)}>{translated?label("隱藏中文","Hide Chinese"):label("顯示中文","Show Chinese")}</button>
    {translated&&<p lang="zh-Hant">{lesson.translation}</p>}
    <h3>{label("重點單字","Key vocabulary")}</h3><dl>{lesson.words.map((w,i)=><div key={i}><dt lang="en">{w.word}</dt><dd lang="zh-Hant">{w.meaning}</dd></div>)}</dl>
    <h3>{label("口說挑戰","Discussion questions")}</h3><ol lang="en">{lesson.questions.map((q,i)=><li key={i}>{q}</li>)}</ol>
    <div className="koolo-news-actions">
     {target==="英文"?<Link className="btn primary" to="/teacher/live?news=1" state={{newsPractice:{...lesson,id:article.id,level}}}>{label("和 AI 老師聊新聞","Discuss with AI teacher")}</Link>:<button className="btn secondary" onClick={()=>setTarget("英文")}>{label("切換學習語言為英文","Switch learning language to English")}</button>}
     <Link className="btn secondary" to="/teacher/pronunciation" state={{phrase:lesson.text,language:"en"}}>{label("開始朗讀糾音","Practise pronunciation")}</Link>
    </div><p className="meta">{label("閱讀免費；即時語音依現行額度使用。","Reading is free; live voice uses your existing allowance.")}</p>
   </article>:<section aria-label={copy.title}>{edition.articles.length===0&&<p>{label("新教材準備中。","New lessons are being prepared.")}</p>}{edition.articles.map(a=><button type="button" className="koolo-news-card" key={a.id} onClick={()=>select(a.id)}><small>{a.source} · {a.publishedAt.slice(0,10)} · {level}</small><strong lang="en">{a.levels[level].title}</strong>{zh&&<span>{a.levels[level].titleZh}</span>}<span lang="en">{a.levels[level].text.split(/(?<=[.!?])\s/)[0]}</span></button>)}</section>}
  </>}
  </>}
 </main>;
}
