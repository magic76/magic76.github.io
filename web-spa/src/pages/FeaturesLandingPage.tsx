import {useEffect,useState,type SyntheticEvent} from "react";
import {Link,useLocation} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {LanguageSwitcher} from "../i18n/LanguageSwitcher";
import {Icon} from "../components/Icon";
import {fetchGuestTrialConfig,formatVoiceTime,resolveGuestVoiceAccess} from "../lib/guestTrial";
import {fetchAccountSession} from "../lib/accountSession";
import seo from "./publicHubSeo.json";
import localizedCopy from "./featuresLandingLocales.json";
import {normalizeUiLocale,type UiLocale} from "../i18n/localeCatalog";
import {freeKeyGuideHref} from "./HomeProductLinks";
import jamesPortrait from "../../../assets/teacher/teacher-james.webp";
import "./featuresLanding.css";

const copy={
 zh:{kicker:"KOOLO · 即時語音 AI 服務",hero1:"即時語音 AI，",hero2:"陪你練英文口說。",introvert:"專為 I 人打造的 AI 語音學習體驗",intro:"怕說錯、怕尷尬、不知道怎麼接話？跟 AI 老師即時語音對話，不必打字，也不用面對陌生人，按照自己的節奏練習英文。",start:"立即免費體驗",more:"認識 Koolo",note:"直接用瀏覽器體驗：依頁面提示完成安全驗證、允許麥克風；免費資格與額度以體驗頁為準，必要時登入。",balance:"今日免費語音剩餘（分:秒）",dialogue:"對話文字示意",heroLabel:"語言，不只是課本上的文字。",learn:"01 / LANGUAGE",learnTitle:"把學過的語言，真正說出口。",learnDesc:"不必等到準備好。與 AI 老師即時語音對話，從旅遊、工作到日常情境練習英文；口說、發音或文法不懂，都能直接開口問老師。",learnCta:"開始練習口說",grammarCta:"瀏覽英文文法教材",pronounce:"情境口說示意",example:"Could you recommend a local restaurant?",pronounceNote:"從一句日常英文開始。",languageNote:"即時英文口說",friend:"02 / CONNECTION",friendTitle:"想聊天的時候，總有個話題。",friendDesc:"遇見不同個性的 AI 朋友。用即時語音聊生活、分享今天發生的事，自然練習開口說英文。",friendCta:"認識 AI 朋友",multi:"03 / MULTI-AI",multiTitle:"多 AI 即時語音討論",multiDesc:"聆聽兩位 AI 角色以不同觀點進行即時語音辯論。你也可以開口加入討論，讓英文練習更有互動感。",multiCta:"體驗多 AI 互動",multiTopic:"雙角色英文辯論",multiJoin:"加入語音討論",byok:"04 / 自備 AI 金鑰",byokTitle:"免費開始，更多使用方式由你決定。",byokDesc:"除了 Koolo 提供的合資格免費語音額度，也可以免費建立自己的 Gemini API Key，使用 Google 支援的 AI 功能。",byokCard:"免費建立金鑰",byokNote:"符合 Google 免費方案資格時不必綁定信用卡。免費模型、配額與使用資格由 Google 決定；部分模型或用量可能需要付費。",byokCta:"查看免費申請圖文教學",explore:"05 / DISCOVERY",exploreTitle:"也可以邊玩邊開口。",exploreDesc:"用語音互動遊戲練習表達。",gamesCta:"探索語音遊戲",end:"今天，就從一句話開始。",endDesc:"不必安裝 App，手機、平板、電腦都可以開啟瀏覽器練習英文口說。",home:"進入 Koolo",privacy:"隱私權政策",contact:"聯絡我們",nav:"產品介紹",skip:"跳至主要內容"},
 en:{kicker:"KOOLO · REAL-TIME AI VOICE",hero1:"Real-time AI voice.",hero2:"Practice speaking English.",introvert:"Designed with introverts in mind",intro:"Worried about making mistakes, awkward moments or what to say next? Speak with a live AI tutor without typing or facing a stranger. Practice English at your own pace.",start:"Try it for free",more:"Discover Koolo",note:"Use your browser: follow the security check and microphone prompts; the practice page confirms free eligibility, balance and any required sign-in.",balance:"Free voice time left today (min:sec)",dialogue:"Example dialogue (text only)",heroLabel:"A language is more than words on a page.",learn:"01 / LANGUAGE",learnTitle:"Put what you learn into words.",learnDesc:"You do not have to feel ready. Practice English with a real-time AI tutor in travel, work and everyday situations. Ask your tutor about speaking, pronunciation or grammar whenever something is unclear.",learnCta:"Start speaking",grammarCta:"Explore English grammar lessons",pronounce:"Speaking example",example:"Could you recommend a local restaurant?",pronounceNote:"Start with one everyday English sentence.",languageNote:"Real-time English conversation",friend:"02 / CONNECTION",friendTitle:"There's always something to talk about.",friendDesc:"Meet AI friends with distinct personalities. Talk about life and share your day while practicing English in real-time voice conversations.",friendCta:"Meet AI friends",multi:"03 / MULTI-AI",multiTitle:"Real-time multi-AI voice discussions",multiDesc:"Listen to two AI characters debate different viewpoints in real time. Join the discussion by voice for a more interactive way to practice English.",multiCta:"Try multi-AI interaction",multiTopic:"Two-character English debate",multiJoin:"Join the voice discussion",byok:"04 / YOUR OWN AI",byokTitle:"Start free. Choose how you use AI.",byokDesc:"In addition to Koolo’s free voice allowance when eligible, you can create your own Gemini API key for free and use supported AI features.",byokCard:"Create a key for free",byokNote:"Eligible Google free-tier projects do not require a credit card. Google determines model access, quotas and eligibility; some models or usage may require payment.",byokCta:"View the illustrated free-key guide",explore:"05 / DISCOVERY",exploreTitle:"Speak while you play.",exploreDesc:"Practice expressing yourself with voice-based interactive games.",gamesCta:"Explore voice games",end:"It all starts with a conversation.",endDesc:"No app installation needed. Open your browser on a phone, tablet or computer to practice speaking English.",home:"Enter Koolo",privacy:"Privacy",contact:"Contact us",nav:"Product overview",skip:"Skip to main content"}
};
type LandingCopy=typeof copy.en;
const translations:Record<Exclude<UiLocale,"zh-TW"|"en">,LandingCopy & {title:string;description:string}>=localizedCopy;
// Forward only standard campaign fields. No source or campaign name is invented.
const campaignKeys=["utm_source","utm_medium","utm_campaign","utm_id","utm_term","utm_content"];
function campaignPath(path:string,search:string){
 const source=new URLSearchParams(search),target=new URLSearchParams();
 for(const key of campaignKeys){const value=source.get(key);if(value)target.set(key,value)}
 const query=target.toString();
 return path+(query?(path.includes("?")?"&":"?")+query:"");
}
// The existing 192px portraits are versioned. The optional 400px variants
// are generated by generate-home-image-variants.py --features-only.
// Use public paths (also copied by the Cloudflare build) for matching SSG
// and hydrated URLs; the glob is only a build-time existence check.
const featureVariants=import.meta.glob("../../../assets/friends/crew_friend_*-400.webp",{eager:true,query:"?url",import:"default"});
const portraitUrl=(name:string,width?:number)=>"/assets/friends/crew_friend_"+name+(width?"-"+width:"")+".webp";
function featurePortraitSet(name:string,hero:boolean,mobile:boolean){
 const original=portraitUrl(name)+" 1024w";
 const medium=featureVariants["../../../assets/friends/crew_friend_"+name+"-400.webp"]?portraitUrl(name,400)+" 400w":null;
 const small=portraitUrl(name,192)+" 192w";
 // On a narrow screen prefer the bounded derivatives, even at high DPR.
 // Without a generated hero variant, retain the full-size hero, not 192px.
 if(mobile)return hero?(medium??undefined):[small,medium].filter(Boolean).join(", ");
 return [hero?null:small,medium,original].filter(Boolean).join(", ");
}
const heroSizes="(max-width: 284px) calc(100vw - 40px), (max-width: 760px) 245px, 320px";
const friendSizes="(max-width: 760px) calc((100vw - 64px) / 3), 180px";
const duetSizes="(max-width: 760px) calc((100vw - 100px) / 2.45), 200px";
function portraitFallback(event:SyntheticEvent<HTMLImageElement>){
 const img=event.currentTarget;
 img.parentElement?.querySelector("source")?.removeAttribute("srcset");
 img.removeAttribute("srcset");
}
function useAdVoiceBalance(){
 const [balance,setBalance]=useState<{remaining:number;limit:number}|null>(null);
 useEffect(()=>{
  let active=true;
  void (async()=>{
   const config=await fetchGuestTrialConfig();
   if(!config.enabled||!config.meteredVoice)return;
   const account=config.memberMetering||config.signinRequired?await fetchAccountSession():undefined;
   const access=resolveGuestVoiceAccess(config,account,false);
   if(active&&(access.phase==="ready"||access.phase==="exhausted")&&access.remaining!==null&&access.limit!==null)
    setBalance({remaining:access.remaining,limit:access.limit});
  })().catch(()=>{/* The destination remains authoritative; never guess a balance. */});
  return()=>{active=false};
 },[]);
 return balance;
}
export default function FeaturesLandingPage(){
 const {i18n}=useTranslation("common");
 const locale=normalizeUiLocale(i18n.language)||"zh-TW";
 const x=locale==="zh-TW"?copy.zh:locale==="en"?copy.en:translations[locale];
 const lang=locale==="zh-TW"?"zh-Hant":locale==="zh-CN"?"zh-Hans":locale;
 const title=locale==="zh-TW"||locale==="en"?seo.find(item=>item.path==="/features"&&item.locale===locale)?.title:translations[locale].title;
 const {search}=useLocation();
 const balance=useAdVoiceBalance();
 const cta=(path:string)=>campaignPath(path,search);
 useEffect(()=>{if(title)document.title=title},[title]);
 return <div className="crew-section-features koolo-ad" lang={lang}>
  <a className="koolo-ad-skip" href="#koolo-ad-main">{x.skip}</a>
  <header className="koolo-ad-header">
   <Link className="koolo-ad-brand" to="/" aria-label="Koolo"><img src="/brand/koolo-wordmark-sticker.png" width="160" height="56" alt="Koolo"/></Link>
   <nav aria-label={x.nav}><LanguageSwitcher/><Link className="koolo-ad-button koolo-ad-header-cta" to={cta("/teacher/live")} aria-describedby="koolo-ad-trial-note">{x.start}</Link></nav>
  </header>
  <main id="koolo-ad-main">
   <section className="koolo-ad-hero">
    <div className="koolo-ad-wrap koolo-ad-hero-inner">
     <div className="koolo-ad-hero-copy">
      <p className="koolo-ad-kicker">{x.kicker}</p><h1>{x.hero1}<span>{x.hero2}</span></h1>
      <p className="koolo-ad-intro"><strong className="koolo-ad-introvert">{x.introvert}</strong>{x.intro}</p>
      <div className="koolo-ad-actions"><Link className="koolo-ad-button" to={cta("/teacher/live")} aria-describedby="koolo-ad-trial-note">{x.start} <span aria-hidden="true">→</span></Link><a className="koolo-ad-textlink" href="#feature-list">{x.more} <span aria-hidden="true">↓</span></a></div>
      <p className="koolo-ad-note" id="koolo-ad-trial-note"><span className="koolo-ad-note-copy">{x.note}</span><span className="koolo-ad-note-balance" aria-hidden={!balance}><strong>{x.balance}：<span className="koolo-ad-note-time">{balance?formatVoiceTime(balance.remaining):"00:00"}</span> / <span className="koolo-ad-note-time">{balance?formatVoiceTime(balance.limit):"00:00"}</span></strong></span></p>
     </div>
     <div className="koolo-ad-hero-visual">
      <div className="koolo-ad-portrait"><picture><source media="(max-width: 760px)" srcSet={featurePortraitSet("zoe",true,true)} sizes={heroSizes}/><img src="/assets/friends/crew_friend_zoe.webp" srcSet={featurePortraitSet("zoe",true,false)} sizes={heroSizes} width="400" height="400" alt="" fetchPriority="high" onError={portraitFallback}/></picture><div className="koolo-ad-portrait-name">Zoe <span aria-hidden="true">✳</span></div></div>
      <div className="koolo-ad-speech"><small>{x.dialogue}</small><span lang="en">Zoe: Hey! How was your day?</span><span lang="en">You: Pretty good, thanks!</span></div>
      <div className="koolo-ad-hero-caption">{x.heroLabel}</div>
     </div>
    </div>
   </section>
   <section className="koolo-ad-band koolo-ad-learning" id="feature-list">
    <div className="koolo-ad-wrap koolo-ad-split">
     <div className="koolo-ad-section-copy"><p className="koolo-ad-kicker">{x.learn}</p><h2>{x.learnTitle}</h2><p>{x.learnDesc}</p>
      {locale==="zh-TW"&&<p>替團隊安排練習？參考<Link to="/guides/employee-english-training/">員工英文課程與培訓規劃指南</Link>。</p>}
      <div className="koolo-ad-actions"><Link className="koolo-ad-button" to={cta("/teacher/live")} aria-describedby="koolo-ad-trial-note">{x.learnCta} →</Link><Link className="koolo-ad-textlink" to={cta("/teacher/course/grammar")}>{x.grammarCta} →</Link></div>
     </div>
     <div className="koolo-ad-learning-visual">
      <img src={jamesPortrait} className="koolo-ad-teacher-photo" width="384" height="384" alt="" loading="lazy" decoding="async"/>
      <div className="koolo-ad-example"><span>{x.pronounce}</span><strong lang="en">{x.example}</strong><small>{x.pronounceNote}</small></div>
      <div className="koolo-ad-language-label">{x.languageNote}</div>
     </div>
    </div>
   </section>
   <section className="koolo-ad-band koolo-ad-friends">
    <div className="koolo-ad-wrap koolo-ad-split koolo-ad-reverse">
     <div className="koolo-ad-section-copy"><p className="koolo-ad-kicker">{x.friend}</p><h2>{x.friendTitle}</h2><p>{x.friendDesc}</p><Link className="koolo-ad-button" to={cta("/chat")}>{x.friendCta} →</Link></div>
     <div className="koolo-ad-friend-visual" aria-hidden="true">{["noah","zoe","yuna"].map((name,i)=><div key={name} className="koolo-ad-friend" data-position={i}><picture><source media="(max-width: 760px)" srcSet={featurePortraitSet(name,false,true)} sizes={friendSizes}/><img src={portraitUrl(name)} srcSet={featurePortraitSet(name,false,false)} sizes={friendSizes} width="240" height="240" alt="" loading="lazy" decoding="async" onError={portraitFallback}/></picture><span>{name[0].toUpperCase()+name.slice(1)}</span></div>)}</div>
    </div>
   </section>
   <section className="koolo-ad-band koolo-ad-multi">
    <div className="koolo-ad-wrap koolo-ad-split">
     <div className="koolo-ad-section-copy"><p className="koolo-ad-kicker">{x.multi}</p><h2>{x.multiTitle}</h2><p>{x.multiDesc}</p><Link className="koolo-ad-button" to={cta("/lab/ai-talk")}>{x.multiCta} →</Link></div>
     <div className="koolo-ad-multi-visual" aria-hidden="true"><p>{x.multiTopic}</p><div className="koolo-ad-duet"><div><img src={jamesPortrait} className="koolo-ad-duet-photo" width="384" height="384" alt="" loading="lazy" decoding="async"/><strong>James</strong></div><span className="koolo-ad-duet-divider">↔</span><div><picture><source media="(max-width: 760px)" srcSet={featurePortraitSet("zoe",false,true)} sizes={duetSizes}/><img src="/assets/friends/crew_friend_zoe.webp" srcSet={featurePortraitSet("zoe",false,false)} sizes={duetSizes} width="240" height="240" alt="" loading="lazy" decoding="async" onError={portraitFallback}/></picture><strong>Zoe</strong></div></div><span className="koolo-ad-join"><Icon name="mic"/>{x.multiJoin}</span></div>
    </div>
   </section>
   <section className="koolo-ad-band koolo-ad-byok">
    <div className="koolo-ad-wrap koolo-ad-split">
     <div className="koolo-ad-section-copy"><p className="koolo-ad-kicker">{x.byok}</p><h2>{x.byokTitle}</h2><p>{x.byokDesc}</p></div>
     <div className="koolo-ad-byok-card"><div className="koolo-ad-byok-mark" aria-hidden="true"><span>✳</span></div><h3>{x.byokCard}</h3><p>{x.byokNote}</p><a className="koolo-ad-button" href={cta(freeKeyGuideHref(locale))}>{x.byokCta} <span aria-hidden="true">→</span></a></div>
    </div>
   </section>
   {/* Evidence slot: publish only owner-approved metrics or testimonials with sources. */}
   <section className="koolo-ad-end"><div className="koolo-ad-wrap"><p className="koolo-ad-kicker">KOOLO</p><h2>{x.end}</h2><p>{x.endDesc}</p><Link className="koolo-ad-button" to={cta("/teacher/live")} aria-describedby="koolo-ad-trial-note">{x.start} →</Link><Link className="koolo-ad-textlink" to={cta("/")}>{x.home} →</Link></div></section>
   <section className="koolo-ad-band koolo-ad-discovery">
    <div className="koolo-ad-wrap koolo-ad-discovery-compact"><div><p className="koolo-ad-kicker">{x.explore}</p><h2>{x.exploreTitle}</h2><p>{x.exploreDesc}</p></div><Link className="koolo-ad-button" to={cta("/games?mode=voice")}>{x.gamesCta} →</Link></div>
   </section>
  </main>
  <footer className="koolo-ad-footer"><Link to="/" aria-label="Koolo"><img src="/brand/koolo-wordmark-sticker.png" width="104" height="36" alt="Koolo"/></Link><Link to="/privacy">{x.privacy}</Link><a href="mailto:cs@koolo.app">{x.contact}</a></footer>
 </div>;
}
