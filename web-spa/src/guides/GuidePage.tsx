import "./guides.css";
import {Arrow} from "../components/Arrow";
import {useEffect} from "react";
import {Link,useParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {getGuide,guideSlugs,type GuideSlug} from "./catalog";
import {localizedGeminiGuide} from "./geminiGuideCopy";
import {trackUsageEvent} from "../analytics/usage";
import {EdEndingQuiz} from "./EdEndingQuiz";
import {TravelEnglishQuiz} from "./TravelEnglishQuiz";
import {guidePractice,guidePracticeHref} from "./articlePractice";


const getLocale=(value:string)=>value==="zh-TW"?"zh":"en";
const url=(slug:GuideSlug)=>"/guides/"+slug+"/";
const canonicalGuideTarget=(target:string)=>/^\/guides\/[a-z0-9-]+$/.test(target)?target+"/":target;

export function GuidePage(){
 const {slug:routeSlug}=useParams();
 const slug=guideSlugs.find(item=>item===routeSlug);
 const {t,i18n}=useTranslation("friends");
 const locale=getLocale(i18n.language),english=locale==="en";
 const isGemini=slug==="gemini-key-for-ai-practice";
 const baseGuide=getGuide(slug,locale);
 const localized=isGemini&&baseGuide?localizedGeminiGuide(baseGuide,i18n.language):null;
 const guide=localized?.guide??baseGuide,ui=localized?.ui;
 useEffect(()=>{if(guide)document.title=guide.title},[guide]);
 if(!guide||!slug)return <section className="guide-error section"><h1>{english?"Guide not found":"找不到這篇指南"}</h1><Link to="/teacher">{english?"Back to Koolo Teacher":"返回 Koolo Teacher"}</Link></section>;
 const workplaceCta=slug==="employee-english-training"&&!english;
 const japaneseGuide=slug==="japanese-learning";
 const related=guideSlugs.filter(other=>other!==slug).slice(0,4);
 const practice=guidePractice(slug),practiceTarget=guidePracticeHref(slug);
 const trackPractice=()=>{if(slug!=="english-phrasal-verbs")trackUsageEvent("guide_cta_click",slug)};
 return <article className="crew-guide">
  <nav className="crew-guide-breadcrumbs" aria-label={ui?.breadcrumb??(english?"Breadcrumb":"麵包屑導覽")}>
   <Link to="/">{ui?.home??(english?"Home":"首頁")}</Link><Arrow className="crew-arrow--plain"/>
   <Link to="/teacher/">Koolo Teacher</Link><Arrow className="crew-arrow--plain"/>
   <span aria-current="page">{guide.label}</span>
  </nav>
  <header className={isGemini?"crew-guide-hero crew-guide-hero--gemini":"crew-guide-hero"}>
   <span className="kicker">KOOLO GUIDES / {guide.label}</span>
   {isGemini&&<div className="crew-gemini-eyebrow">{ui?.eyebrow??(english?"GET STARTED · 5 STEPS":"新手入門 · 5 個步驟")}</div>}
   <h1>{guide.headline}</h1>
   <p>{guide.intro}</p>
   {!isGemini&&<p className="crew-guide-practice-phrase" lang={practice.language}>{practice.phrase}</p>}
   <div className="crew-guide-actions">
    {slug==="gemini-key-for-ai-practice"&&<a className="btn" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">{ui?.google??(english?"Create a free key with Google":"前往 Google 免費申請")} <Arrow direction="up-right"/></a>}
    {isGemini?<Link className="btn secondary" to={guide.target} onClick={trackPractice}>{guide.cta} <Arrow direction="right"/></Link>:japaneseGuide?<Link className="btn" to={guide.target} onClick={trackPractice}>{guide.cta} <Arrow direction="right"/></Link>:<Link className="btn" to={practiceTarget} onClick={trackPractice}>{t("articlePractice.start")} <Arrow direction="right"/></Link>}
    {slug!=="gemini-key-for-ai-practice"&&<Link className="btn secondary" to={canonicalGuideTarget(guide.secondaryTarget)}>{guide.secondary}</Link>}
   </div>
   <small className="crew-guide-requirement">{isGemini?ui?.requirement??t("articlePractice.help"):t("articlePractice.help")}</small>
  </header>
  <div className={isGemini?"crew-guide-layout crew-guide-layout--gemini":"crew-guide-layout"}>
   <div className="crew-guide-main">
    {slug==="english-pronunciation"&&<EdEndingQuiz english={english}/>}
    {slug==="travel-english-dialogues"&&<TravelEnglishQuiz english={english}/>}
    <section className="crew-guide-summary" aria-label={ui?.summaryAria??(english?"Key takeaways":"重點整理")}>
     <h2>{ui?.summary??(english?"What to remember":"先記住這三件事")}</h2>
     <ul>{guide.bullets.map(item=><li key={item}>{item}</li>)}</ul>
    </section>
    {isGemini&&<h2 className="crew-gemini-flow-title">{ui?.flow??(english?"Create your key in five steps":"跟著 5 個步驟免費申請")}</h2>}
    {guide.sections.map((section,index)=><section className={isGemini?(index<5?"crew-guide-section crew-gemini-step-card":"crew-guide-section crew-gemini-help-card"):"crew-guide-section"} key={section.heading}>
     {(!isGemini||index<5)&&<span className="crew-guide-step">{isGemini?<><span className="crew-gemini-step-label">{ui?.step??(english?"STEP":"步驟")}</span>{index+1}</>:<>0{index+1}</>}</span>}
     <h2>{section.heading}</h2>
     {section.paragraphs.map(p=><p key={p}>{p}</p>)}
     {section.inlineLink&&<p>{section.inlineLink.before}<Link to={section.inlineLink.target}>{section.inlineLink.label}</Link>{section.inlineLink.after}</p>}
     {section.table&&<><div className="crew-guide-comparison-scroll" role="region" aria-label={section.heading} tabIndex={0}>
      <table className="crew-guide-comparison">
       <thead><tr>{section.table.headers.map(header=><th key={header} scope="col">{header}</th>)}</tr></thead>
       <tbody>{section.table.rows.map(([mode,...cells])=><tr key={mode}><th scope="row">{mode}</th>{cells.map((cell,i)=><td key={i}>{cell}</td>)}</tr>)}</tbody>
      </table>
     </div><p className="crew-guide-comparison-note">{section.table.note}</p></>}
     {section.weeks?.map(week=><section className="crew-guide-week" key={week.heading}>
      <h3>{week.heading}</h3>
      {week.paragraphs.map(p=><p key={p}>{p}</p>)}
      {week.sample&&<div className="crew-guide-sample"><strong>{week.sample.label}</strong><blockquote lang="en">{week.sample.text}</blockquote><small>{week.sample.note}</small></div>}
     </section>)}
     {section.link&&<Link className="btn secondary" to={section.link.target} onClick={trackPractice}>{section.link.label} <Arrow direction="right"/></Link>}
     {section.image&&<figure className={isGemini?"crew-gemini-screenshot":"crew-guide-image"}><img className="crew-guide-screenshot" src={section.image.src} alt={section.image.alt} width={section.image.width} height={section.image.height} loading="lazy" decoding="async"/>{isGemini&&<figcaption>{section.image.alt}</figcaption>}</figure>}
     {isGemini&&index===4&&<Link className="btn crew-gemini-setup-cta" to={guide.target} onClick={trackPractice}>{guide.cta} <Arrow direction="right"/></Link>}
     {section.sample&&<div className="crew-guide-sample">
      <strong>{section.sample.label}</strong>
      {section.sample.text.startsWith("https://")?
       <a href={section.sample.text} target="_blank" rel="noopener noreferrer">{section.sample.text} <Arrow direction="up-right"/></a>:
       <blockquote lang="en">{section.sample.text}</blockquote>}
      <small>{section.sample.note}</small>
     </div>}
    </section>)}
    <section className="crew-guide-faq" aria-label={ui?.faq??(english?"Frequently asked questions":"常見問題")}>
     <h2>{ui?.faq??(english?"Frequently asked questions":"常見問題")}</h2>
     {guide.faq.map(entry=><details key={entry.question}><summary>{entry.question}</summary><p>{entry.answer}</p></details>)}
     {slug==="gemini-key-for-ai-practice"&&<p><a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noopener noreferrer">{ui?.billing??(english?"Google billing and free-tier eligibility":"Google 官方計費與免費資格")}</a> · <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noopener noreferrer">{ui?.terms??(english?"Gemini API terms":"Gemini API 使用條款")}</a></p>}
    </section>
    <section className="crew-guide-end">
     {workplaceCta?<><h2>{t("articlePractice.heading")}</h2>
      <p>{guide.ctaNote}</p>
      <div className="crew-guide-chat-actions">
       <Link className="crew-guide-chat-primary" to={guide.target} onClick={trackPractice}>{guide.cta}</Link>
       <Link className="crew-guide-chat-secondary" to={guide.secondaryTarget}>{guide.secondary}</Link>
      </div></>:<>
     <h2>{t("articlePractice.heading")}</h2>
     <blockquote className="crew-guide-practice-phrase" lang={practice.language}>{practice.phrase}</blockquote>
     <p>{t("articlePractice.help")}</p>
     <div className="crew-guide-chat-actions">
      <Link className="crew-guide-chat-primary" to={japaneseGuide?guide.target:practiceTarget} onClick={trackPractice}>{japaneseGuide?guide.cta:t("articlePractice.start")}</Link>
      <Link className="crew-guide-chat-secondary" to={japaneseGuide?guide.secondaryTarget:"/fortune?daily=1"}>{japaneseGuide?guide.secondary:t("contentChat.todayFortune")}</Link>
     </div>
     {!isGemini&&!japaneseGuide&&<Link className="btn secondary" to={guide.target} onClick={trackPractice}>{guide.cta} <Arrow/></Link>}</>}
    </section>
   </div>
   <aside className="crew-guide-aside" aria-label={ui?.asideAria??(english?"Other useful guides":"其他指南")}>
    <h2>{ui?.aside??(english?"Continue exploring":"延伸閱讀")}</h2>
    <div className="crew-guide-related">{related.map(s=><Link key={s} to={url(s)}>
     <strong>{s==="ai-english-speaking"?(english?"AI English Speaking Practice":"AI 英文口說練習"):getGuide(s,locale)?.headline}</strong><Arrow direction="right"/>
    </Link>)}</div>
   </aside>
  </div>
 </article>;
}
