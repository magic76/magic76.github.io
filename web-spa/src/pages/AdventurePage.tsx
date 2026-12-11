import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Icon,type IconName} from "../components/Icon";
import {useClientReady} from "../lib/useClientReady";
import {useTeacherStore} from "../store/teacherStore";
import {SectionFrame} from "./SectionFrame";
import {adventureLabel} from "./crewNavigation";
import "./adventurePage.css";

export default function AdventurePage(){
 const {i18n}=useTranslation("common");
 const locale=i18n.resolvedLanguage||i18n.language,zh=locale.startsWith("zh");
 const ready=useClientReady(),target=useTeacherStore(s=>s.targetLanguage);
 const english=!ready||target==="英文";
 const entries:{to:string;icon:IconName;title:string;desc:string}[]=[
  {to:"/games/nonsense",icon:"image",title:zh?"荒謬新聞":"Absurd news",desc:zh?"即興報導，練習口說":"Improvise a news report and practice speaking"},
  {to:"/games/crazy-court",icon:"scene",title:zh?"荒謬法庭":"Crazy court",desc:zh?"用對話與論點影響判決":"Use conversation and arguments to influence the verdict"}
 ];
 return <SectionFrame section="adventure">
  <header className="crew-section-heading"><h1>{adventureLabel(locale)}</h1><p>{zh?"用語言體驗另一種人生。":"Experience another life through language."}</p></header>
  <section className="crew-adventure-hero" aria-labelledby="crew-adventure-emperor-title">
   <div className="crew-adventure-kicker"><span className="crew-adventure-icon" aria-hidden="true"><Icon name="compass"/></span><small>{zh?"沉浸式英文劇情 · 三章試玩":"Immersive English story · Three-chapter pilot"}</small></div>
   <h2 id="crew-adventure-emperor-title">{zh?"穿越後，我成了皇帝":"I woke up as the emperor"}</h2>
   <p>{zh?"面對異國使者，用英文作出影響王朝的選擇。":"Meet a foreign envoy and make choices that shape your dynasty in English."}</p>
   {english?<Link className="crew-adventure-start btn" to="/teacher/scenarios?story=emperor">{zh?"開始／繼續冒險":"Start or continue adventure"}</Link>:<Link className="crew-adventure-start btn" to="/learn">{zh?"請先在學習頁選擇英文":"Choose English in Learn first"}</Link>}
  </section>
  <section className="crew-section-discover"><h2>{zh?"語言挑戰":"Language challenges"}</h2><div className="crew-section-grid">{entries.map(entry=><Link className="crew-section-card" key={entry.to} to={entry.to}><span className="crew-section-card-icon"><Icon name={entry.icon}/></span><span className="crew-section-card-copy"><strong>{entry.title}</strong><small>{entry.desc}</small></span></Link>)}</div></section>
 </SectionFrame>;
}
