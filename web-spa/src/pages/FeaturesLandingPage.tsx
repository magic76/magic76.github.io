import {useEffect} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {LanguageSwitcher} from "../i18n/LanguageSwitcher";
import {Icon,type IconName} from "../components/Icon";
import seo from "./publicHubSeo.json";
import {TeacherAvatar} from "../teacher/TeacherAvatar";
import {getTeacherProfile} from "../teacher/teacherProfiles";
import "./featuresLanding.css";

type Feature={to:string;icon:IconName;tone:string;zh:[string,string,string];en:[string,string,string]};
const features:Feature[]=[
 {to:"/teacher/live",icon:"learn-speaking",tone:"mint",zh:["AI 語言老師","像跟真人一樣練習對話，從旅遊、工作到生活情境，讓 AI 老師陪你開口。","開始口說"],en:["AI language tutor","Practice real conversations for travel, work and everyday life with an AI tutor.","Start speaking"]},
 {to:"/teacher/pronunciation",icon:"learn-pronunciation",tone:"blue",zh:["朗讀糾音","讀出一段文字，找出發音與重音可以改善的地方。","練習朗讀"],en:["Pronunciation practice","Read a passage aloud and discover where you can improve your pronunciation and stress.","Practice reading aloud"]},
 {to:"/learn",icon:"book-open",tone:"mint",zh:["語言自學教材","英文、日文、中文教材，從單字、文法到閱讀，按自己的步調學習。","探索教材"],en:["Language learning materials","Study English, Japanese and Chinese at your own pace, from vocabulary and grammar to reading.","Explore lessons"]},
 {to:"/chat",icon:"chat-heart",tone:"rose",zh:["AI 朋友","認識不同個性的 AI 朋友，聊聊日常，或在自然對話中練習語言。","認識朋友"],en:["AI friends","Meet AI friends with distinct personalities, chat about your day or practice a language naturally.","Meet friends"]},
 {to:"/lab/ai-talk",icon:"learn-duet",tone:"blue",zh:["多 AI 語音互動","聆聽兩位 AI 角色辯論，也能加入討論。","體驗多 AI 互動"],en:["Multi-AI voice interaction","Listen to two AI characters debate and join the discussion.","Try multi-AI interaction"]},
 {to:"/games",icon:"gamepad",tone:"gold",zh:["互動遊戲","猜數字、五子棋、海龜湯、荒謬法庭，選擇動腦或語音互動。","開始遊戲"],en:["Interactive games","Play number puzzles, Gomoku, mysteries or Crazy Court: choose brain teasers or voice-based games.","Play a game"]},
 {to:"/fortune",icon:"fortune",tone:"violet",zh:["命理探索","從免費命盤與每日小卡探索自己的特質，作為生活反思的參考。","探索命盤"],en:["Fortune exploration","Explore your traits through free readings and daily cards for personal reflection.","Explore readings"]},
 {to:"/souls",icon:"image",tone:"rose",zh:["物品角色 Souls","用照片建立專屬角色，探索讓生活物品擁有個性的互動體驗。","建立角色"],en:["Souls","Create a character from a photo and explore giving everyday objects a personality.","Create a character"]},
];

const copy={
 zh:{kicker:"KOOLO · 即時語音 AI 服務",hero1:"即時語音 AI，",hero2:"讓互動更像真的。",intro:"不只打字，直接開口與 AI 即時互動。練習口說、朗讀糾音、和 AI 朋友聊天，還能加入多位 AI 角色的語音討論。",start:"立即免費體驗",more:"認識 Koolo",note:"直接開啟瀏覽器即可體驗 · 語音免費額度依當日可用情況為準",heroLabel:"語言，不只是課本上的文字。",learn:"01 / LANGUAGE",learnTitle:"把學過的語言，真正說出口。",learnDesc:"不必等到準備好。與 AI 老師即時語音對話，朗讀文章、練習發音與重音，再用自學教材累積實力。",learnCta:"開始練習口說",readCta:"朗讀糾音",materialsCta:"探索自學教材",pronounce:"朗讀練習",example:"Could you recommend a local restaurant?",pronounceNote:"從發音、重音到流暢度，逐步練習。",languageNote:"英文 · 日文 · 中文教材",friend:"02 / CONNECTION",friendTitle:"想聊天的時候，總有個話題。",friendDesc:"遇見不同個性的 AI 朋友。用即時語音聊生活、練語言、分享今天發生的事，自然開口就好。",friendCta:"認識 AI 朋友",multi:"03 / MULTI-AI",multiTitle:"不只一對一。一起聊，更有趣。",multiDesc:"選擇兩位 AI 角色，聆聽他們以不同觀點進行即時語音辯論。你也可以開口加入討論，讓英文練習更有互動感。",multiCta:"體驗多 AI 互動",multiNote:"可用模式與語音額度依實際資格及當日供應為準。",multiTopic:"雙角色英文辯論",multiJoin:"加入語音討論",explore:"04 / DISCOVERY",exploreTitle:"生活不只一種玩法。",exploreDesc:"從有趣的遊戲到命理探索，還有更多意想不到的 AI 體驗。",end:"今天，就從一句話開始。",endDesc:"不必安裝 App，手機、平板、電腦都可以體驗。部分進階功能依各頁資格及費用說明為準。",home:"進入 Koolo",privacy:"隱私權政策",contact:"聯絡我們",nav:"產品介紹",skip:"跳至主要內容"},
 en:{kicker:"KOOLO · REAL-TIME AI VOICE",hero1:"Real-time AI voice.",hero2:"More natural interaction.",intro:"Speak directly with AI in real time. Practice conversation and pronunciation, chat with AI friends, or join a discussion between AI characters.",start:"Try it for free",more:"Discover Koolo",note:"Open in your browser · Free voice time is subject to daily availability",heroLabel:"A language is more than words on a page.",learn:"01 / LANGUAGE",learnTitle:"Put what you learn into words.",learnDesc:"You don't have to feel ready. Practice everyday conversations with a real-time AI voice tutor, read aloud, work on pronunciation and build confidence with lessons.",learnCta:"Start speaking",readCta:"Practice pronunciation",materialsCta:"Explore lessons",pronounce:"Read aloud",example:"Could you recommend a local restaurant?",pronounceNote:"Practice pronunciation, stress and fluency step by step.",languageNote:"English · Japanese · Chinese materials",friend:"02 / CONNECTION",friendTitle:"There's always something to talk about.",friendDesc:"Meet AI friends with distinct personalities. Talk about life, practice a language and share your day in real-time voice conversations.",friendCta:"Meet AI friends",multi:"03 / MULTI-AI",multiTitle:"More than one-on-one.",multiDesc:"Choose two AI characters and listen to them debate different viewpoints in real time. Join the discussion by voice for a more interactive way to practice English.",multiCta:"Try multi-AI interaction",multiNote:"Available modes and voice time depend on eligibility and daily availability.",multiTopic:"Two-character English debate",multiJoin:"Join the voice discussion",explore:"04 / DISCOVERY",exploreTitle:"There's more to explore.",exploreDesc:"From playful games to personal reflection, discover more unexpected AI experiences.",end:"It all starts with a conversation.",endDesc:"No app installation needed. Use your phone, tablet or computer. Advanced features are subject to their own eligibility and pricing.",home:"Enter Koolo",privacy:"Privacy",contact:"Contact us",nav:"Product overview",skip:"Skip to main content"}
};
const art:Record<string,string>={"/games":"games","/fortune":"fortune","/souls":"souls"};
const wave=[18,33,22,45,61,34,77,48,94,58,110,69,89,49,64,32,49,23,35,16];
function Wave(){return <svg className="koolo-ad-wave" viewBox="0 0 240 120" width="240" height="120" aria-hidden="true">{wave.map((h,i)=><rect key={i} x={4+i*12} y={(120-h)/2} width="5" height={h} rx="2.5" fill="currentColor"/>)}</svg>}
export default function FeaturesLandingPage(){
 const {i18n}=useTranslation("common");
 const zh=(i18n.resolvedLanguage||i18n.language)==="zh-TW";
 const x=zh?copy.zh:copy.en;
 useEffect(()=>{const meta=seo.find(item=>item.path==="/features"&&item.locale===(zh?"zh-TW":"en"));if(meta)document.title=meta.title},[zh]);
 return <div className="crew-section-features koolo-ad" lang={zh?"zh-Hant":"en"}>
  <a className="koolo-ad-skip" href="#koolo-ad-main">{x.skip}</a>
  <header className="koolo-ad-header">
   <Link className="koolo-ad-brand" to="/" aria-label="Koolo"><img src="/brand/koolo-wordmark-koo-v2.svg" width="160" height="48" alt="Koolo"/></Link>
   <nav aria-label={x.nav}><LanguageSwitcher/><Link className="koolo-ad-button koolo-ad-header-cta" to="/teacher/live">{x.start}</Link></nav>
  </header>
  <main id="koolo-ad-main">
   <section className="koolo-ad-hero">
    <div className="koolo-ad-wrap koolo-ad-hero-inner">
     <div className="koolo-ad-hero-copy">
      <p className="koolo-ad-kicker">{x.kicker}</p><h1>{x.hero1}<span>{x.hero2}</span></h1>
      <p className="koolo-ad-intro">{x.intro}</p>
      <div className="koolo-ad-actions"><Link className="koolo-ad-button" to="/teacher/live">{x.start} <span aria-hidden="true">→</span></Link><a className="koolo-ad-textlink" href="#feature-list">{x.more} <span aria-hidden="true">↓</span></a></div>
      <p className="koolo-ad-note">{x.note}</p>
     </div>
     <div className="koolo-ad-hero-visual" aria-hidden="true">
      <div className="koolo-ad-portrait"><img src="/assets/friends/crew_friend_zoe.webp" width="400" height="600" alt="" fetchPriority="high"/><div className="koolo-ad-portrait-name">Zoe <span>✳</span></div></div>
      <div className="koolo-ad-speech">Hey! How was your day?<Wave/></div>
      <div className="koolo-ad-hero-caption">{x.heroLabel}</div>
     </div>
    </div>
   </section>
   <section className="koolo-ad-band koolo-ad-learning" id="feature-list">
    <div className="koolo-ad-wrap koolo-ad-split">
     <div className="koolo-ad-section-copy"><p className="koolo-ad-kicker">{x.learn}</p><h2>{x.learnTitle}</h2><p>{x.learnDesc}</p>
      <div className="koolo-ad-actions"><Link className="koolo-ad-button" to="/teacher/live">{x.learnCta} →</Link></div>
      <div className="koolo-ad-sub-links"><Link to="/teacher/pronunciation">{x.readCta} →</Link><Link to="/learn">{x.materialsCta} →</Link></div>
     </div>
     <div className="koolo-ad-learning-visual" aria-hidden="true">
      <TeacherAvatar profile={getTeacherProfile("james")} className="koolo-ad-teacher-photo" decorative portrait/>
      <div className="koolo-ad-example"><span>{x.pronounce}</span><strong>{x.example}</strong><Wave/><small>{x.pronounceNote}</small></div>
      <div className="koolo-ad-language-label">{x.languageNote}</div>
     </div>
    </div>
   </section>
   <section className="koolo-ad-band koolo-ad-friends">
    <div className="koolo-ad-wrap koolo-ad-split koolo-ad-reverse">
     <div className="koolo-ad-section-copy"><p className="koolo-ad-kicker">{x.friend}</p><h2>{x.friendTitle}</h2><p>{x.friendDesc}</p><Link className="koolo-ad-button" to="/chat">{x.friendCta} →</Link></div>
     <div className="koolo-ad-friend-visual" aria-hidden="true">{["noah","zoe","yuna"].map((name,i)=><div key={name} className="koolo-ad-friend" data-position={i}><img src={"/assets/friends/crew_friend_"+name+".webp"} width="240" height="360" alt="" loading="lazy" decoding="async"/><span>{name[0].toUpperCase()+name.slice(1)}</span></div>)}</div>
    </div>
   </section>
   <section className="koolo-ad-band koolo-ad-multi">
    <div className="koolo-ad-wrap koolo-ad-split">
     <div className="koolo-ad-section-copy"><p className="koolo-ad-kicker">{x.multi}</p><h2>{x.multiTitle}</h2><p>{x.multiDesc}</p><Link className="koolo-ad-button" to="/lab/ai-talk">{x.multiCta} →</Link><p className="koolo-ad-eligibility">{x.multiNote}</p></div>
     <div className="koolo-ad-multi-visual" aria-hidden="true"><p>{x.multiTopic}</p><div className="koolo-ad-duet"><div><TeacherAvatar profile={getTeacherProfile("james")} className="koolo-ad-duet-photo" decorative portrait/><strong>James</strong></div><Wave/><div><img src="/assets/friends/crew_friend_zoe.webp" width="240" height="300" alt="" loading="lazy" decoding="async"/><strong>Zoe</strong></div></div><span className="koolo-ad-join"><Icon name="mic"/>{x.multiJoin}</span></div>
    </div>
   </section>
   <section className="koolo-ad-band koolo-ad-discovery">
    <div className="koolo-ad-wrap"><p className="koolo-ad-kicker">{x.explore}</p><h2>{x.exploreTitle}</h2><p className="koolo-ad-discovery-intro">{x.exploreDesc}</p>
     <div className="koolo-ad-explore-grid">{features.filter(f=>art[f.to]).map(f=>{const [title,desc,action]=zh?f.zh:f.en;return <Link className="koolo-ad-story" key={f.to} to={f.to}><img src={"/assets/explore/"+art[f.to]+".webp"} width="1200" height="800" alt="" loading="lazy" decoding="async"/><div><span className="koolo-ad-story-icon"><Icon name={f.icon}/></span><h3>{title}</h3><p>{desc}</p><strong>{action} →</strong></div></Link>})}</div>
    </div>
   </section>
   <section className="koolo-ad-end"><div className="koolo-ad-wrap"><p className="koolo-ad-kicker">KOOLO</p><h2>{x.end}</h2><p>{x.endDesc}</p><Link className="koolo-ad-button" to="/teacher/live">{x.start} →</Link><Link className="koolo-ad-textlink" to="/">{x.home} →</Link></div></section>
  </main>
  <footer className="koolo-ad-footer"><Link to="/" aria-label="Koolo"><img src="/brand/koolo-wordmark-koo-v2.svg" width="104" height="32" alt="Koolo"/></Link><Link to="/privacy">{x.privacy}</Link><a href="mailto:cs@koolo.app">{x.contact}</a></footer>
 </div>;
}
