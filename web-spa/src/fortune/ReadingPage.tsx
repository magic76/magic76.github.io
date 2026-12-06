import {Arrow} from "../components/Arrow";
import {fetchAdminDisplayAccess} from "../lib/adminDisplayAccess";
import{useEffect,useState}from"react";import{trackUsageEvent}from"../analytics/usage";import{GeminiSetupNotice}from"../components/GeminiSetupNotice";import{useTranslation}from"react-i18next";import{Link,useNavigate,useSearchParams}from"react-router-dom";import{ensureFortuneServices,geminiKey}from"../lib/runtime";import{BaZiTabs}from"./result/BaZiTabs";import{TarotTabs}from"./result/TarotTabs";import{VedicTabs}from"./result/VedicTabs";import{FortuneProfileTools}from"./ProfileTools";import{FortuneYearHighlights}from"./YearHighlights";import{FortuneReadingOverview}from"./ReadingOverview";import type{FortuneMode,FortuneProfile,FortuneReading}from"./types";import{computeCurrentPhase}from"./currentPhase";import{FortuneSummaryCard}from"./FortuneSummaryCard";import{resolveBirthOffset}from"./birthPlaceSearch";import"./result/depth.css";import{FortuneShareDialog}from"./FortuneShareDialog";
import{readCurrentFortuneReading,setCurrentFortuneReading}from"./premiumStore";
import{PaidBookEntry}from"./PaidBookEntry";
import{FortuneBaZiFreeSummary}from"./FortuneBaZiFreeSummary";
import{FortuneIdentityCard}from"./FortuneIdentityCard";
import{buildFortuneCardModel}from"./fortuneCardModel";
import{fortuneCopy}from"./fortuneJourneyI18n";import{dailyProfileHash}from"./dailyCard";import{readDailyKindChoice,resolveDailyKind}from"./dailyStore";

const copy:Record<FortuneMode,[string,string]>={bazi:["八字","看懂你的基本性格、做事方式，以及目前正走到哪一段。"],tarot:["塔羅生命靈數","從核心性格、人生主題與時間節奏，整理現在最值得看的重點。"],vedic:["印度星盤","從出生底盤、人生週期與目前行運，整理現在最值得看的重點。"]};
const EMPTY:FortuneProfile={birthDate:"",birthTime:"",gender:"1",city:"",latitude:"",longitude:"",utcOffset:"",timeZoneId:"",aiStyle:"normal"};

// Display-only preview: keep the existing Fortune Live authorization and billing unchanged.
function AdminBaZiVoiceEntry({children}:{children:React.ReactNode}){
 const [authorized,setAuthorized]=useState(false);
 useEffect(()=>{
  let active=true;
  void fetchAdminDisplayAccess().then(allowed=>{if(active)setAuthorized(allowed)}).catch(()=>{if(active)setAuthorized(false)});
  return()=>{active=false};
 },[]);
 return authorized?<div className="fortune-conversation-actions">{children}</div>:null;
}

export function FortuneReadingPage(){
 const {t,i18n}=useTranslation("fortune");
 const[formError,setFormError]=useState("");
 const[shareOpen,setShareOpen]=useState(false);
 const[showAiSetup,setShowAiSetup]=useState<"voice"|null>(null);
 const[oneLine,setOneLine]=useState("");
 const[revealId,setRevealId]=useState<string|null>(null);
 useEffect(()=>{if(!revealId)return;const timer=window.setTimeout(()=>setRevealId(null),480);return()=>window.clearTimeout(timer)},[revealId]);
 const[params,setParams]=useSearchParams(),nav=useNavigate(),initial=(params.get("mode") as FortuneMode)||"bazi",fromDaily=params.get("from")==="daily";
 const[mode,setModeState]=useState<FortuneMode>(copy[initial]?initial:"bazi"),[p,setP]=useState<FortuneProfile>(EMPTY),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[reading,setReading]=useState<FortuneReading|null>(null),[showInput,setShowInput]=useState(true),[loadError,setLoadError]=useState("");
 useEffect(()=>{
  // Social crawlers use the server-side shell; these tags cover in-app SPA navigation.
  const image="https://koolo.app/social/og/fortune-koolo-v1.png";
  const title="我算出了自己的命格身份！換你看看，你是哪一型？";
  const desc="Koolo Fortune｜八字、塔羅生命靈數與印度星盤，看看你的命格身份是哪一型。";
  const fields:[string,string,string][]=[
   ["property","og:type","website"],["property","og:title",title],
   ["property","og:description",desc],["property","og:image",image],
   ["property","og:url","https://koolo.app/fortune/reading"],
   ["name","twitter:card","summary_large_image"],
   ["name","twitter:title",title],["name","twitter:description",desc],["name","twitter:image",image]
  ];
  const restore:(()=>void)[]=[];
  for(const [attr,name,value] of fields){
   let element=document.head.querySelector<HTMLMetaElement>('meta['+attr+'="'+name+'"]');
   if(element){const old=element.content;element.content=value;restore.push(()=>{element!.content=old})}
   else{element=document.createElement("meta");element.setAttribute(attr,name);element.content=value;document.head.appendChild(element);const created=element;restore.push(()=>created.remove())}
  }
  return()=>{restore.reverse().forEach(fn=>fn())};
 },[]);
 useEffect(()=>{void ensureFortuneServices().then(()=>{const saved=window.CrewFortuneProfile.load();setP(x=>({...x,...saved}));const historyId=params.get("history");if(historyId){const old=readCurrentFortuneReading(historyId);if(old){setModeState(old.mode);setP(old.profile);setReading(old);setShareOpen(false);setShowInput(false)}else{setCurrentFortuneReading(null)}}else{setCurrentFortuneReading(null)}setReady(true)}).catch(()=>setLoadError(t("reading.moduleError")))},[]);
 const setMode=(m:FortuneMode)=>{setFormError("");setModeState(m);setParams(fromDaily?{mode:m,from:"daily"}:{mode:m});setCurrentFortuneReading(null);setReading(null);setShareOpen(false);setShowInput(true)};
 const field=(k:keyof FortuneProfile)=>(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement>)=>{setFormError("");const next={...p,[k]:e.target.value};setP(k==="birthDate"||k==="birthTime"||k==="timeZoneId"?{...next,utcOffset:resolveBirthOffset(next)}:next)};
 function validate(){if(!p.birthDate)return t("reading.birthdayRequired");if((mode==="bazi"||mode==="vedic")&&!p.birthTime)return t("reading.timeRequired");if(mode==="vedic"&&(!p.latitude||!p.longitude||!resolveBirthOffset(p)))return t("reading.locationRequired");return""}
 function calculate(profile:FortuneProfile=p){
  if(mode==="bazi")return window.CrewFortuneBaZi.calculate(profile.birthDate,profile.birthTime,Number(profile.gender),new Date());
  if(mode==="tarot")return window.CrewFortuneTarot.calculate(profile.birthDate,new Date());
  const base=window.CrewFortuneVedic.calculate(profile,new Date());return window.CrewFortuneVedicEnrich.enrich(base,profile,new Date());
 }
 async function run(){
  if(!ready)return;const error=validate();if(error){setFormError(error);return}setFormError("");setBusy(true);const resolved={...p,utcOffset:resolveBirthOffset(p)};window.CrewFortuneProfile.save({...resolved,mode});
  try{
   const result=calculate(resolved);if(!result||typeof result!=="object")throw new Error("Invalid fortune calculation");
   const item:FortuneReading={id:"reading_"+Date.now(),mode,createdAt:new Date().toISOString(),profile:resolved,result,summary:t("home."+mode)+" · "+(result.fourPillars||result.birthCardDisplay||("Lagna "+result.lagnaSign))};
   trackUsageEvent("fortune_calculated",mode);setRevealId(item.id);setReading(item);setShareOpen(false);setShowInput(false);setCurrentFortuneReading(item);setParams(fromDaily?{mode,history:item.id,from:"daily"}:{mode,history:item.id},{replace:true});
  }catch{setLoadError(t("reading.calcFailed"))}finally{setBusy(false)}
 }
 function ask(topic?:string){if(!reading)return;if(!geminiKey()){setShowAiSetup("voice");window.requestAnimationFrame(()=>document.getElementById("fortune-ai-setup")?.scrollIntoView({behavior:"smooth",block:"center"}));return}localStorage.removeItem("crew_fortune_live_prompt");if(topic){const topics:Record<string,string>={overview:"整體底盤",personality:"性格與天賦",career:"事業與職涯",wealth:"財富與資源",relationships:"感情與人際",family:"家庭與生活",currentCycle:"人生階段",longTerm:"長期節奏",keyYears:"重要年份",advice:"如何使用解讀"};localStorage.setItem("crew_fortune_live_prompt","請先針對這份已計算命盤的「"+(topics[topic]||topic)+"」主題做白話講解，說明實際命盤依據及傳統上的意義，不編造事件或機率。")}setCurrentFortuneReading(reading);nav("/fortune/live?from=reading&history="+encodeURIComponent(reading.id))}
 const teacherReady=Boolean(geminiKey());
 const locale=i18n.resolvedLanguage||i18n.language;
 const labels=fortuneCopy(locale);
 const teacherAction=<button type="button" className="fortune-teacher-primary-action" onClick={()=>ask()}>{teacherReady?labels.voice:t("reading.askTeacherSetup")} <Arrow/></button>;
 const teacherSetup=reading&&showAiSetup&&!geminiKey()?<div className="fortune-ai-entry-setup" id="fortune-ai-setup"><p>{t("reading.needKey")}</p><GeminiSetupNotice returnTo={"/fortune/reading?history="+encodeURIComponent(reading.id)}/></div>:null;
 const Result=reading?.mode==="bazi"?BaZiTabs:reading?.mode==="tarot"?TarotTabs:VedicTabs;
 const cardView=reading?buildFortuneCardModel(reading.mode,reading.result,locale,oneLine):null;
 // Return to the originating daily card only for the explicit daily setup journey.
 // Ordinary chart results have no daily promotion or embedded daily card.
 const returnHref=fromDaily?(reading?
  "/fortune?daily=1&chart="+dailyProfileHash(reading.profile)+"&kind="+
  resolveDailyKind(reading.mode,reading.profile.birthTime,readDailyKindChoice()):"/fortune?daily=1"):"/fortune";
 function goDeep(){
  const target=document.getElementById("fortune-reading-report");
  target?.focus({preventScroll:true});
  target?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
 }
 const identityEntry=reading&&cardView?<div className={"fortune-collectible-hero "+reading.mode}>
  <div className="fortune-collectible-art">
   {cardView.artSrc?<img src={cardView.artSrc} alt="" loading="lazy" decoding="async" onError={event=>{event.currentTarget.hidden=true}}/>:null}
   <span className="fortune-collectible-fallback" aria-hidden="true">✦</span>
  </div>
  <div className="fortune-collectible-copy">
   <span className="fortune-identity-kicker">{labels.myCharacter}</span>
   <h3>{cardView.title}</h3>
   <div className="fortune-identity-chips">{cardView.chips.map(chip=><span key={chip}>{chip}</span>)}</div>
  </div>
  <button className="fortune-reading-secondary-action fortune-hero-share" type="button" aria-label={labels.share} onClick={()=>setShareOpen(true)}>{labels.shareShort}</button>
 </div>:null;
 return <><Link className="text-button" to={returnHref}><Arrow direction="left" className="crew-arrow--plain"/> Koolo Fortune</Link>{showInput&&<section className="hero"><span className="kicker">Koolo Fortune</span><h1>{t("home."+mode)}</h1><p>{t("reading.intro."+mode)}</p></section>}
 {loadError&&<div className="spa-error" role="alert">{loadError}<button className="btn secondary" onClick={()=>window.location.reload()}>{t("reading.retry")}</button></div>}
 {showInput?<section className="fortune-input-page section"><div className="panel fortune-profile-form"><div className="section-head"><h2>{t("reading.yourProfile")}</h2><small>{t("reading.once")}</small></div>{fromDaily&&<p className="fortune-daily-setup-hint">{t("reading.dailySetupHint")}</p>}{mode!=="bazi"&&<><label className="label">{t("reading.mode")}</label><select className="field" value={mode} onChange={e=>setMode(e.target.value as FortuneMode)}><option value="bazi">{t("home.bazi")}</option><option value="tarot">{t("home.tarot")}</option><option value="vedic">{t("home.vedic")}</option></select></>}<label className="label">{t("reading.birthday")}</label><input className="field" type="date" value={p.birthDate} onChange={field("birthDate")}/>{mode!=="tarot"&&<><label className="label">{t("reading.birthTime")}</label><input className="field" type="time" value={p.birthTime} onChange={field("birthTime")}/></>}{mode==="bazi"&&<><label className="label">{t("reading.gender")}</label><select className="field" value={p.gender} onChange={field("gender")}><option value="1">{t("reading.male")}</option><option value="0">{t("reading.female")}</option></select></>}{mode==="vedic"&&<><FortuneProfileTools mode={mode} profile={p} onChange={setP}/><details className="fortune-advanced-place"><summary>{t("reading.advancedBirth")}</summary><div className="two"><label><span className="label">Latitude</span><input className="field" value={p.latitude} onChange={field("latitude")}/></label><label><span className="label">Longitude</span><input className="field" value={p.longitude} onChange={field("longitude")}/></label></div><label className="label">{t("reading.timeZone")}</label><input className="field" value={p.timeZoneId} onChange={field("timeZoneId")} placeholder="Asia/Taipei"/><label className="label">{t("reading.offset")}</label><input className="field" value={p.utcOffset} onChange={field("utcOffset")}/></details></>}{mode!=="vedic"&&<FortuneProfileTools mode={mode} profile={p} onChange={setP}/>}{formError&&<div className="spa-error" role="alert">{formError}</div>}<div className="actions fortune-calc-actions"><button className="btn" disabled={busy||!ready} onClick={()=>void run()}>{busy?t("reading.calculating"):t("reading.calculate")}</button></div></div></section>:
 <section className="fortune-result-page section" data-new-reveal={reading?.id===revealId?"true":"false"}>
 <section id="fortune-deep-exploration" className="fortune-deep-exploration" tabIndex={-1}>
  {reading!.mode==="bazi"&&<FortuneBaZiFreeSummary result={reading!.result} identityEntry={identityEntry}/>}
  {reading!.mode!=="bazi"&&<FortuneReadingOverview mode={reading!.mode} result={reading!.result} phase={computeCurrentPhase(reading!.mode,reading!.result,reading!.profile.birthDate,new Date())} identityEntry={identityEntry}/>}
  {reading!.mode!=="bazi"&&<FortuneSummaryCard mode={reading!.mode} result={reading!.result} phase={computeCurrentPhase(reading!.mode,reading!.result,reading!.profile.birthDate,new Date())} ai="" loading={false} onHeadline={setOneLine}/>}
  {reading!.mode!=="bazi"&&<details className="fortune-reading-extra"><summary>{t("reading.topic.keyYears")}</summary><div className="fortune-reading-extra-body"><FortuneYearHighlights mode={reading!.mode} result={reading!.result} phase={computeCurrentPhase(reading!.mode,reading!.result,reading!.profile.birthDate,new Date())}/></div></details>}
  <details className="fortune-reading-extra"><summary>{labels.deep}</summary><div className="fortune-reading-extra-body"><FortuneIdentityCard reading={reading!} onContinue={goDeep} compact/></div></details>
  <details className="fortune-reading-extra"><summary>{labels.rawChart}</summary><div className="fortune-reading-extra-body"><Result result={reading!.result} ai=""/></div></details>
  <section className="fortune-reading-services" aria-label={labels.services}>
   <PaidBookEntry mode={reading!.mode} result={reading!.result} key={reading!.id}/>
   {reading!.mode==="bazi"?<AdminBaZiVoiceEntry>{teacherAction}{showAiSetup==="voice"&&teacherSetup}</AdminBaZiVoiceEntry>:<div className="fortune-conversation-actions">{teacherAction}{showAiSetup==="voice"&&teacherSetup}</div>}
  </section>
  <footer className="fortune-reading-end">
   <button className="fortune-reading-edit" type="button" onClick={()=>{setShowAiSetup(null);setShareOpen(false);setCurrentFortuneReading(null);setReading(null);setParams({mode},{replace:true});setShowInput(true)}}>{t("reading.edit")}</button>
  </footer>
 </section></section>}
 {reading&&!showInput&&<FortuneShareDialog reading={reading} oneLine={oneLine} open={shareOpen} onClose={()=>setShareOpen(false)}/>}
 </>}
