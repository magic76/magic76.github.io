import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {dailySkill,skillsFor,skillPractice,loadGeneratedSkills,type GeneratedSkill,type SkillArticle,type SkillCategory} from "./dailySkills";
const categories:Record<SkillCategory,readonly [string,string]>={prefix:["字首","Prefix"],root:["字根","Root"],suffix:["字尾","Suffix"],contrast:["單字辨析","Word contrasts"],grammar:["實用文法","Grammar"],expression:["道地表達","Natural expressions"],reading:["閱讀技巧","Reading skills"]};
function SkillDetail({article,zh}:{article:SkillArticle;zh:boolean}){
 const [answer,setAnswer]=useState(false),lesson=skillPractice(article);
 return <article className="koolo-news-article">
  <Link to="/news" className="btn secondary small">{zh?"所有技巧":"All skills"}</Link>
  <p className="meta">{categories[article.category][zh?0:1]} · {article.level}</p>
  <h2 lang="en">{article.title}</h2>{zh&&<p>{article.titleZh}</p>}
  <p className="koolo-news-text" lang={zh?"zh-Hant":"en"}>{zh?article.explanationZh:article.explanation}</p>
  <h3>{zh?"例句與用法":"Examples"}</h3>
  <div className="koolo-skill-examples">{article.examples.map(([word,meaning,sentence,translation])=><div key={word}><strong lang="en">{word}</strong>{zh&&<span lang="zh-Hant">{meaning}</span>}<p lang="en">{sentence}</p>{zh&&<small lang="zh-Hant">{translation}</small>}</div>)}</div>
  <h3>{zh?"常見陷阱":"Watch out"}</h3><p>{zh?article.cautionZh:article.caution}</p>
  <h3>{zh?"試試看":"Try it"}</h3><p lang="en">{article.question}</p>
  <button className="btn secondary small" aria-expanded={answer} onClick={()=>setAnswer(x=>!x)}>{answer?(zh?"隱藏答案":"Hide answer"):(zh?"查看答案":"Show answer")}</button>
  {answer&&<p lang="en"><strong>{article.answer}</strong></p>}
  <div className="koolo-news-actions"><Link className="btn primary" to="/teacher/live?news=1" state={{newsPractice:lesson}}>{zh?"和 AI 老師練習":"Practise with AI teacher"}</Link><Link className="btn secondary" to="/teacher/pronunciation" state={{phrase:article.examples.map(x=>x[2]).join(" "),language:"en"}}>{zh?"朗讀例句糾音":"Practise pronunciation"}</Link></div>
  <p className="meta">{zh?"閱讀免費；即時語音依現行額度使用。":"Reading is free; live voice uses your existing allowance."}</p>
 </article>
}
export function DailySkillsPanel({language,tip,zh}:{language:string;tip:string|null;zh:boolean}){
 const [generated,setGenerated]=useState<GeneratedSkill[]|null>(null),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{
  if(language!=="en")return;
  const ctrl=new AbortController();
  loadGeneratedSkills(ctrl.signal).then(data=>{if(!ctrl.signal.aborted){setGenerated(data);setFailed(false)}}).catch(()=>{if(!ctrl.signal.aborted)setFailed(true)});
  return()=>ctrl.abort();
 },[language,retry]);
 const articles=skillsFor(language,generated??[]),today=dailySkill(language,Date.now(),generated??[]),selected=articles.find(a=>a.id===tip);
 if(!today)return <p>{zh?"這個語言的每日技巧教材尚未開放。":"Daily skills for this language are not available yet."}</p>;
 if(selected)return <SkillDetail key={selected.id} article={selected} zh={zh}/>;
 if(tip&&generated===null&&!failed)return <p role="status">{zh?"載入教材…":"Loading lesson…"}</p>;
 if(tip&&failed)return <p role="alert">{zh?"新教材暫時無法載入。":"New lessons are temporarily unavailable."} <button className="btn secondary small" onClick={()=>{setFailed(false);setRetry(x=>x+1)}}>{zh?"重試":"Retry"}</button> <Link to="/news">{zh?"返回所有技巧":"All skills"}</Link></p>;
 if(tip)return <p role="alert">{zh?"找不到教材。":"Lesson not found."} <Link to="/news">{zh?"返回所有技巧":"All skills"}</Link></p>;
 return <section aria-label={zh?"每日技巧":"Daily skills"}>
  <Link className="koolo-skill-today" to={"/news?tip="+today.id}><small>{zh?"今日技巧":"TODAY'S SKILL"} · {categories[today.category][zh?0:1]}</small><strong lang="en">{today.title}</strong>{zh&&<span>{today.titleZh}</span>}<p>{zh?today.explanationZh:today.explanation}</p><span>{zh?"開始學習":"Start learning"} →</span></Link>
  {failed&&<p className="meta" role="status">{zh?"新教材暫時無法載入，仍可閱讀既有教材。":"New lessons are temporarily unavailable; original lessons remain available."} <button className="btn secondary small" onClick={()=>{setFailed(false);setRetry(x=>x+1)}}>{zh?"重試":"Retry"}</button></p>}
  <h2>{zh?"技巧文章":"Skill articles"} <small>· {articles.length}</small></h2>
  {articles.filter(a=>a.id!==today.id).map(a=><Link className="koolo-news-card" key={a.id} to={"/news?tip="+a.id}><small>{categories[a.category][zh?0:1]} · {a.level}</small><strong lang="en">{a.title}</strong>{zh&&<span>{a.titleZh}</span>}</Link>)}
 </section>
}
