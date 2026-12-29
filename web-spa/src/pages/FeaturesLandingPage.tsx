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
import zoePortrait from "../../../assets/friends/crew_friend_zoe.webp";
import "./featuresLanding.css";

const copy={
 zh:{kicker:"KOOLO · 即時語音 AI 服務",hero1:"即時語音 AI，",hero2:"陪你開口練英文。",introvert:"專為 I 人打造的沉浸式 AI 語音體驗",intro:"怕說錯、怕尷尬、不知道怎麼接話？滿版沉浸式即時語音通話搭配即時翻譯、自然打斷與行內修正，也能隨手拍課本或生活畫面直接開聊。",start:"立即免費體驗",more:"認識 Koolo",note:"直接用瀏覽器體驗：依頁面提示完成安全驗證、允許麥克風；免費資格與額度以體驗頁為準，必要時登入。",balance:"今日免費語音剩餘（分:秒）",dialogue:"對話文字示意",heroLabel:"語言，不只是課本上的文字。",learn:"01 / IMMERSIVE SPEAKING",learnTitle:"滿版沉浸通話，開口就有回饋。",learnDesc:"與 AI 老師一對一即時語音對話，支援隨時按光圈打斷、即時翻譯、行內更道地說法與建議回覆；搭配口說能力評估、個人化學習計畫、英文小技巧與練發音，穩步累積口說實力。",learnCta:"開始練習口說",grammarCta:"瀏覽英文文法教材",pronounce:"情境口說示意",example:"Could you recommend a local restaurant?",pronounceNote:"從一句日常英文開始，即時獲得自然修正。",languageNote:"即時沉浸口說",friend:"03 / AI FRIENDS & TUTORS",friendTitle:"16 位 AI 朋友與老師，想聊就有伴。",friendDesc:"從輕鬆聊日常的 AI 朋友到陪練口說的 AI 老師，滿版人物陪伴感（也可一鍵開關全屏背景），自由切換角色與語速，讓英文融入每天的生活。",friendCta:"認識 AI 朋友",multi:"02 / SNAP & LEARN",multiTitle:"拍什麼、聊什麼：相機陪讀與便利貼。",multiDesc:"首頁一鍵拍照直接開聊，或將畫面存進學習便利貼收藏牆；通話中開啟 4:3 即時相機還能用手勢指題目，讓 AI 老師看著同一頁陪你讀課本、聊生活。",multiCta:"開啟 AI 陪讀",multiTopic:"4:3 即時相機 · 手勢指題目 · 學習便利貼",multiJoin:"拍照直接問老師",byok:"04 / 自備 AI 金鑰",byokTitle:"免費開始，更多使用方式由你決定。",byokDesc:"除了 Koolo 提供的合資格免費語音額度，也可以免費建立自己的 Gemini API Key，使用 Google 支援的 AI 功能。",byokCard:"免費建立金鑰",byokNote:"符合 Google 免費方案資格時不必綁定信用卡。免費模型、配額與使用資格由 Google 決定；部分模型或用量可能需要付費。",byokCta:"查看免費申請圖文教學",explore:"05 / MORE WAYS TO PLAY",exploreTitle:"更多互動玩法：雙 AI 辯論與語音遊戲。",exploreDesc:"想換個節奏？加入雙角色即時英文辯論，或用語音互動遊戲邊玩邊開口。",gamesCta:"探索語音遊戲",end:"今天，就從一句話開始。",endDesc:"不必安裝 App，手機、平板、電腦都可以開啟瀏覽器練習英文口說。",home:"進入 Koolo",privacy:"隱私權政策",contact:"聯絡我們",nav:"產品介紹",skip:"跳至主要內容"},
 en:{kicker:"KOOLO · REAL-TIME AI VOICE",hero1:"Real-time AI voice.",hero2:"Practice speaking English.",introvert:"Immersive AI voice practice built for introverts",intro:"Worried about making mistakes or what to say next? Enjoy full-screen real-time voice calls with live translations, natural turn-taking and inline feedback—or snap any page or photo to talk about it right away.",start:"Try it for free",more:"Discover Koolo",note:"Use your browser: follow the security check and microphone prompts; the practice page confirms free eligibility, balance and any required sign-in.",balance:"Free voice time left today (min:sec)",dialogue:"Example dialogue (text only)",heroLabel:"A language is more than words on a page.",learn:"01 / IMMERSIVE SPEAKING",learnTitle:"Full-screen voice calls with live feedback.",learnDesc:"Speak one-on-one with an AI tutor with tap-to-interrupt, live translation, inline natural-phrasing tips and reply hints. Pair it with speaking assessments, personalized plans, daily English tips and pronunciation coaching.",learnCta:"Start speaking",grammarCta:"Explore English grammar lessons",pronounce:"Speaking example",example:"Could you recommend a local restaurant?",pronounceNote:"Start with one everyday sentence and get gentle inline feedback.",languageNote:"Immersive English conversation",friend:"03 / AI FRIENDS & TUTORS",friendTitle:"16 AI friends and tutors, always ready to talk.",friendDesc:"Switch freely between casual AI friends and structured AI tutors. Enjoy a full-screen portrait backdrop (toggleable anytime) and pick the personality and pace that fits your mood.",friendCta:"Meet AI friends",multi:"02 / SNAP & LEARN",multiTitle:"Snap a photo, learn from real life.",multiDesc:"Capture anything from the home screen to start talking or save it to your study notes wall. During calls, open the 4:3 live camera and point at text or objects for hands-free AI textbook reading.",multiCta:"Try AI Textbook Camera",multiTopic:"4:3 live camera · Gesture pointing · Study notes",multiJoin:"Snap & ask your tutor",byok:"04 / YOUR OWN AI",byokTitle:"Start free. Choose how you use AI.",byokDesc:"In addition to Koolo’s free voice allowance when eligible, you can create your own Gemini API key for free and use supported AI features.",byokCard:"Create a key for free",byokNote:"Eligible Google free-tier projects do not require a credit card. Google determines model access, quotas and eligibility; some models or usage may require payment.",byokCta:"View the illustrated free-key guide",explore:"05 / MORE WAYS TO PLAY",exploreTitle:"More ways to speak: multi-AI debates & voice games.",exploreDesc:"Ready for a change of pace? Join live two-AI English debates or practice speaking through interactive voice games.",gamesCta:"Explore voice games",end:"It all starts with a conversation.",endDesc:"No app installation needed. Open your browser on a phone, tablet or computer to practice speaking English.",home:"Enter Koolo",privacy:"Privacy",contact:"Contact us",nav:"Product overview",skip:"Skip to main content"}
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
      <div className="koolo-ad-portrait"><picture><source media="(max-width: 760px)" srcSet={featurePortraitSet("zoe",true,true)} sizes={heroSizes}/><img src={zoePortrait} srcSet={featurePortraitSet("zoe",true,false)} sizes={heroSizes} width="400" height="400" alt="" fetchPriority="high" onError={portraitFallback}/></picture><div className="koolo-ad-portrait-name">Zoe <span aria-hidden="true">✳</span></div></div>
      <div className="koolo-ad-speech"><small>{x.dialogue}</small><span lang="en">Zoe: Hey! How was your day?</span><span lang="en">You: Pretty good, thanks!</span></div>
      <div className="koolo-ad-hero-caption">{x.heroLabel}</div>
     </div>
     <div className="koolo-ad-pillars">
      <Link className="koolo-ad-pillar" to={cta("/teacher/live")} aria-describedby="koolo-ad-trial-note"><span className="koolo-ad-pillar-tag"><Icon name="mic"/>{x.learn}</span><strong>{x.learnTitle}</strong><span className="koolo-ad-pillar-cta">{x.learnCta} <span aria-hidden="true">→</span></span></Link>
      <Link className="koolo-ad-pillar" to={cta("/teacher/textbook")}><span className="koolo-ad-pillar-tag"><Icon name="image"/>{x.multi}</span><strong>{x.multiTitle}</strong><span className="koolo-ad-pillar-cta">{x.multiCta} <span aria-hidden="true">→</span></span></Link>
      <Link className="koolo-ad-pillar" to={cta("/chat")}><span className="koolo-ad-pillar-tag"><Icon name="chat-heart"/>{x.friend}</span><strong>{x.friendTitle}</strong><span className="koolo-ad-pillar-cta">{x.friendCta} <span aria-hidden="true">→</span></span></Link>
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
   <section className="koolo-ad-band koolo-ad-multi">
    <div className="koolo-ad-wrap koolo-ad-split koolo-ad-reverse">
     <div className="koolo-ad-section-copy"><p className="koolo-ad-kicker">{x.multi}</p><h2>{x.multiTitle}</h2><p>{x.multiDesc}</p><div className="koolo-ad-actions"><Link className="koolo-ad-button" to={cta("/teacher/textbook")}>{x.multiCta} →</Link><Link className="koolo-ad-textlink" to={cta("/notes")}>{locale==="zh-TW"?"查看學習便利貼":locale==="zh-CN"?"查看学习便利贴":"View study notes"} →</Link></div></div>
     <div className="koolo-ad-multi-visual" aria-hidden="true"><p>{x.multiTopic}</p><div className="koolo-ad-duet"><div><img src={jamesPortrait} className="koolo-ad-duet-photo" width="384" height="384" alt="" loading="lazy" decoding="async"/><strong>James</strong></div><span className="koolo-ad-duet-divider">📷</span><div><picture><source media="(max-width: 760px)" srcSet={featurePortraitSet("zoe",false,true)} sizes={duetSizes}/><img src={zoePortrait} srcSet={featurePortraitSet("zoe",false,false)} sizes={duetSizes} width="240" height="240" alt="" loading="lazy" decoding="async" onError={portraitFallback}/></picture><strong>Zoe</strong></div></div><span className="koolo-ad-join"><Icon name="image"/>{x.multiJoin}</span></div>
    </div>
   </section>
   <section className="koolo-ad-band koolo-ad-friends">
    <div className="koolo-ad-wrap koolo-ad-split">
     <div className="koolo-ad-section-copy"><p className="koolo-ad-kicker">{x.friend}</p><h2>{x.friendTitle}</h2><p>{x.friendDesc}</p><Link className="koolo-ad-button" to={cta("/chat")}>{x.friendCta} →</Link></div>
     <div className="koolo-ad-friend-visual" aria-hidden="true">{["noah","zoe","yuna"].map((name,i)=><div key={name} className="koolo-ad-friend" data-position={i}><picture><source media="(max-width: 760px)" srcSet={featurePortraitSet(name,false,true)} sizes={friendSizes}/><img src={portraitUrl(name)} srcSet={featurePortraitSet(name,false,false)} sizes={friendSizes} width="240" height="240" alt="" loading="lazy" decoding="async" onError={portraitFallback}/></picture><span>{name[0].toUpperCase()+name.slice(1)}</span></div>)}</div>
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
    <div className="koolo-ad-wrap koolo-ad-discovery-compact"><div><p className="koolo-ad-kicker">{x.explore}</p><h2>{x.exploreTitle}</h2><p>{x.exploreDesc}</p></div><div className="koolo-ad-actions"><Link className="koolo-ad-button" to={cta("/games?mode=voice")}>{x.gamesCta} →</Link><Link className="koolo-ad-textlink" to={cta("/lab/ai-talk")}>{locale==="zh-TW"?"雙 AI 語音辯論":locale==="zh-CN"?"双 AI 语音辩论":"Multi-AI debate"} →</Link></div></div>
   </section>
  </main>
  <footer className="koolo-ad-footer"><Link to="/" aria-label="Koolo"><img src="/brand/koolo-wordmark-sticker.png" width="104" height="36" alt="Koolo"/></Link><Link to="/privacy">{x.privacy}</Link><a href="mailto:cs@koolo.app">{x.contact}</a></footer>
 </div>;
}
