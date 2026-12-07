import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {Icon,type IconName} from "../components/Icon";
import "./featuresLanding.css";

type Feature={to:string;icon:IconName;tone:string;zh:[string,string,string];en:[string,string,string]};
const features:Feature[]=[
 {to:"/teacher/live",icon:"learn-speaking",tone:"mint",zh:["AI 語言老師","像跟真人一樣練習對話，從旅遊、工作到生活情境，讓 AI 老師陪你開口。","開始口說"],en:["AI language tutor","Practice real conversations for travel, work and everyday life with an AI tutor.","Start speaking"]},
 {to:"/teacher/pronunciation",icon:"learn-pronunciation",tone:"blue",zh:["朗讀糾音","讀出一段文字，找出發音與重音可以改善的地方。","練習朗讀"],en:["Pronunciation practice","Read a passage aloud and discover where you can improve your pronunciation and stress.","Practice reading aloud"]},
 {to:"/learn",icon:"book-open",tone:"mint",zh:["語言自學教材","英文、日文、中文教材，從單字、文法到閱讀，按自己的步調學習。","探索教材"],en:["Language learning materials","Study English, Japanese and Chinese at your own pace, from vocabulary and grammar to reading.","Explore lessons"]},
 {to:"/chat",icon:"chat-heart",tone:"rose",zh:["AI 朋友","認識不同個性的 AI 朋友，聊聊日常，或在自然對話中練習語言。","認識朋友"],en:["AI friends","Meet AI friends with distinct personalities, chat about your day or practice a language naturally.","Meet friends"]},
 {to:"/explore/translate",icon:"audio-lines",tone:"blue",zh:["即時語音翻譯","在聽別人說與自己說之間切換，跨語言溝通更自然。","體驗翻譯"],en:["Live voice translation","Switch between listening and speaking to communicate across languages.","Try translation"]},
 {to:"/games",icon:"gamepad",tone:"gold",zh:["互動遊戲","猜數字、五子棋、海龜湯、荒謬法庭，選擇動腦或語音互動。","開始遊戲"],en:["Interactive games","Play number puzzles, Gomoku, mysteries or Crazy Court: choose brain teasers or voice-based games.","Play a game"]},
 {to:"/fortune",icon:"fortune",tone:"violet",zh:["命理探索","從免費命盤與每日小卡探索自己的特質，作為生活反思的參考。","探索命盤"],en:["Fortune exploration","Explore your traits through free readings and daily cards for personal reflection.","Explore readings"]},
 {to:"/research",icon:"sparkles",tone:"blue",zh:["AI 研究情報","閱讀 AI 技術、研究與新發現，掌握值得關注的變化。","閱讀情報"],en:["AI research briefings","Read about AI technology, research and new discoveries.","Read briefings"]},
 {to:"/souls",icon:"image",tone:"rose",zh:["物品角色 Souls","用照片建立專屬角色，探索讓生活物品擁有個性的互動體驗。","建立角色"],en:["Souls","Create a character from a photo and explore giving everyday objects a personality.","Create a character"]},
];
const wave=[13,20,30,19,42,28,58,36,74,49,84,56,94,65,110,78,124,92,108,76,89,56,70,44,56,30,41,24,29,18,12];
const copy={
 zh:{eyebrow:"AI 語音生活夥伴",headline:"讓 AI 不只是聊天，而是生活的一部分。",intro:"開口學語言、找朋友聊聊、玩遊戲，探索更多可能。Koolo 讓你用自己的方式體驗 AI。",start:"立即免費體驗",more:"看看所有功能",note:"直接在瀏覽器使用 · 語音免費額度依當日可用情況為準",heading:"今天，你想做什麼？",sub:"從一件感興趣的事開始。每個功能都能直接進入體驗。",end:"從今天開始，體驗不一樣的 AI。",endNote:"手機、平板、電腦皆可透過瀏覽器使用。部分進階或付費功能依各頁說明為準。",home:"進入 Koolo"},
 en:{eyebrow:"Your AI voice companion",headline:"Make AI part of everyday life.",intro:"Speak a new language, meet AI friends, play games and explore new possibilities. Experience AI your way with Koolo.",start:"Try it for free",more:"Explore all features",note:"Use your browser · Free voice time is subject to daily availability",heading:"What would you like to do today?",sub:"Start with what interests you. Every feature has a direct link to try it.",end:"Discover a different way to experience AI.",endNote:"Use your browser on a phone, tablet or computer. Advanced and paid features are subject to their own terms.",home:"Enter Koolo"}
};
export default function FeaturesLandingPage(){
 const {i18n}=useTranslation("common");
 const zh=(i18n.resolvedLanguage||i18n.language)==="zh-TW";
 const x=zh?copy.zh:copy.en;
 return <div className="crew-section-features koolo-features" lang={zh?"zh-Hant":"en"}>
  <section className="koolo-features-hero" aria-labelledby="features-title">
   <div className="koolo-features-hero-copy">
    <p className="koolo-features-eyebrow">{x.eyebrow}</p>
    <h1 id="features-title">{x.headline}</h1>
    <p>{x.intro}</p>
    <div className="koolo-features-actions">
     <Link className="koolo-features-primary" to="/teacher/live">{x.start}<span aria-hidden="true"> →</span></Link>
     <a className="koolo-features-secondary" href="#feature-list">{x.more}</a>
    </div>
    <small>{x.note}</small>
   </div>
   <div className="koolo-features-orb" aria-hidden="true">
    <svg viewBox="0 0 320 160" width="320" height="160" focusable="false">
     {wave.map((h,i)=><rect key={i} x={8+i*10} y={(160-h)/2} width="4" height={h} rx="2" fill="currentColor" opacity={0.35+0.65*(1-Math.abs(i-15)/16)}/>)}
    </svg>
   </div>
  </section>
  <section id="feature-list" className="koolo-features-list" aria-labelledby="features-heading">
   <div className="koolo-features-heading"><h2 id="features-heading">{x.heading}</h2><p>{x.sub}</p></div>
   <div className="koolo-features-grid">
    {features.map(feature=>{
     const [title,desc,action]=zh?feature.zh:feature.en;
     return <Link className="koolo-features-card" data-tone={feature.tone} key={feature.to} to={feature.to}>
      <span className="koolo-features-icon"><Icon name={feature.icon}/></span>
      <h3>{title}</h3><p>{desc}</p>
      <span className="koolo-features-link">{action}<span aria-hidden="true"> →</span></span>
     </Link>;
    })}
   </div>
  </section>
  <section className="koolo-features-end">
   <h2>{x.end}</h2><p>{x.endNote}</p>
   <Link className="koolo-features-primary" to="/">{x.home}<span aria-hidden="true"> →</span></Link>
  </section>
 </div>;
}
