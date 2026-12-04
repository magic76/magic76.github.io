import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Arrow} from "../components/Arrow";
import {PlayStoreLink} from "../components/PlayStoreLink";
import {isCrewAndroidShell} from "../lib/platform";
import {Icon,type IconName} from "../components/Icon";
import {MyAccountGroups} from "./MyAccountGroups";
import {useClientReady} from "../lib/useClientReady";
import {history} from "../lib/runtime";
import {learningDeck} from "../teacher/learningDeck";
import {completedLessonsSummary} from "../teacher/completedLessonsSummary";
import {SectionFrame} from "./SectionFrame";
type Entry={title:string;desc:string;to:string;icon:IconName;tag?:string};
type PageCopy={eyebrow:string;title:string;intro:string;items:Entry[]};
const copy:PageCopy={
  eyebrow:"MY Koolo",title:"我的 Koolo",intro:"把你的紀錄、收藏、個人設定放在一起，首頁不用全部展示。",
  items:[
   {title:"我的命盤",desc:"重新查看先前算過的命盤。",to:"/fortune/history",icon:"fortune"},
   {title:"我的故事",desc:"返回故事書架與個人作品。",to:"/story/me",icon:"story"},
   {title:"個人記憶",desc:"檢視及管理老師記住的學習內容。",to:"/teacher/memory",icon:"cards"},
   {title:"設定與 API Key",desc:"語言、模型、聲音及隱私選項。",to:"/settings",icon:"settings"},
   {title:"學習回顧",desc:"查看老師提供的歷史練習報告。",to:"/teacher/reports",icon:"book"}
  ]
 };
const englishCopy:PageCopy={
  eyebrow:"MY Koolo",title:"My Koolo",intro:"Your progress, saved content and preferences in one place.",
  items:[
   {title:"My readings",desc:"Reopen saved fortune charts.",to:"/fortune/history",icon:"fortune"},
   {title:"My stories",desc:"Return to your story bookshelf and creations.",to:"/story/me",icon:"story"},
   {title:"Learning memories",desc:"Review the study details your tutor remembers.",to:"/teacher/memory",icon:"cards"},
   {title:"Settings and API key",desc:"Language, model, voice and privacy options.",to:"/settings",icon:"settings"},
   {title:"Learning reports",desc:"Review past speaking feedback.",to:"/teacher/reports",icon:"book"}
  ]
 };

const itemKeys=["readings","stories","memory","settings","reports"] as const;
export function MeSectionPage(){
 const {t,i18n}=useTranslation(["home","teacher"]);
 const en=i18n.language!=="zh-TW";
 const source=en?englishCopy:copy;
 const prefix="sectionHubs.me.";
 const x={
  ...source,title:t(prefix+"title"),intro:t(prefix+"intro"),
  items:source.items.map((item,i)=>({...item,title:t(prefix+"items."+itemKeys[i]+".title"),desc:t(prefix+"items."+itemKeys[i]+".desc")}))
 };
 const clientReady=useClientReady();
 const sessions=clientReady?history("teacher"):null;
 const meStats=sessions?{sessions:sessions.length,lessons:completedLessonsSummary(),saved:learningDeck().length,reports:sessions.filter((item:any)=>Boolean(item.report)).length}:null;
 return <SectionFrame section="me">
  <header className="crew-section-heading">
   <span className="kicker">{x.eyebrow}</span><h1>{x.title}</h1><p>{x.intro}</p>
  </header>
  <section className="section panel crew-me-summary" aria-label={en?"My learning snapshot":"我的學習摘要"}>
   <div className="teacher-stats">
    <div><strong>{meStats?.sessions??"—"}</strong><span>{en?"Practices":"練習次數"}</span></div>
    <div><strong>{meStats?.lessons??"—"}</strong><span>{en?"Lessons":"完成課程"}</span></div>
    <div><strong>{meStats?.saved??"—"}</strong><span>{en?"Saved phrases":"收藏片語"}</span></div>
   </div>
   <div className="actions">
    <Link className="btn secondary small" to="/teacher/phrasebook?view=review">{t("teacher:my.phrases")} <Arrow/></Link>
    {Boolean(meStats?.reports)&&<Link className="btn secondary small" to="/teacher/reports">{t("teacher:my.reports")} <Arrow/></Link>}
   </div>
  </section>
  <Link to="/learn" className="crew-section-hero">
   <span className="crew-section-hero-icon"><Icon name="history"/></span>
   <span className="crew-section-hero-copy"><span className="crew-section-eyebrow">{t(prefix+"hero.tag")}</span>
    <strong>{en?"Continue learning":"繼續學習"}</strong>
    <small>{en?"Pick up a lesson or start another practice.":"回到課程或開始下一次練習。"}</small>
   </span>
   <Arrow className="crew-section-arrow"/>
  </Link>
  <MyAccountGroups items={x.items}/>
  {clientReady&&!isCrewAndroidShell()&&<PlayStoreLink product="teacher" compact/>}
  <p className="crew-section-footnote">{t("sectionHubs.me.footnote")}</p>
 </SectionFrame>;
}
export default MeSectionPage;
