import {addDeckItem} from "../teacher/learningDeck";
import {normalizeLearningLanguage,speakLearningText} from "../teacher/learningSpeech";
import type{LearningFeedback}from"./learningFeedback.mjs";
import{useState}from"react";
import{Link,useLocation}from"react-router-dom";
import{useTranslation}from"react-i18next";
import{getCrewFriend}from"../friends/friendProfiles";
import{copyShareLink,nativeShare,publicShareUrl,shareLabels}from"../lib/shareTools";
import"./guestTrialExperience.css";

/** Display only; the Live hook enforces the independent five-minute deadline. */
export function GuestTrialCountdown({secondsLeft,paid=false}:{secondsLeft:number;paid?:boolean}){
 const {t,i18n}=useTranslation("common");
 const timeLabel=paid?(/^zh(?:-|$)/i.test(i18n.resolvedLanguage||i18n.language)?"購買時間":"Purchased time"):t("guestTrial.timeLeft");
 if(secondsLeft<=0)return null;
 const soon=secondsLeft<=10;
 return <div className={"guest-trial-countdown"+(soon?" is-soon":"")} role="timer" aria-label={timeLabel+": "+secondsLeft+"s"}>
  <strong className="guest-trial-countdown-number" aria-hidden="true">{secondsLeft}s</strong>
  <div className="guest-trial-countdown-copy"><small>{timeLabel}</small>
   {soon&&<strong role="status" aria-live="polite">{t("guestTrial.almostDone")}</strong>}</div>
 </div>;
}

type RecapTurn={input?:string;output?:string};
/** Prefer a responded-to input; a final unresponded input is only a fallback. */
function recapSentence(turns:readonly RecapTurn[]):string{
 let fallback="";
 for(let i=turns.length-1;i>=0;i--){
  const turn=turns[i],input=turn.input?.trim().replace(/\s+/g," ")||"";
  if(!/[\p{L}\p{N}]/u.test(input))continue;
  const chars=Array.from(input),sentence=chars.length>96?chars.slice(0,96).join("")+"…":input;
  if(turn.output?.trim()||/[.!?。！？]$/u.test(input))return sentence;
  if(!fallback)fallback=sentence;
 }
 return fallback;
}

/** Keep the recap in session and the original free destinations available. */
export function GuestTrialFinish({expired,failed,name,onRetry,metered=false,paid=false,quotaExhausted=false,turns,lang,exitTo,correction}:{expired:boolean;failed:boolean;name?:string;onRetry?:()=>void;metered?:boolean;paid?:boolean;quotaExhausted?:boolean;turns?:readonly RecapTurn[];lang?:string;exitTo?:string;correction?:LearningFeedback|null}){
 const {t,i18n}=useTranslation(["common","voice"]);
 const [shareStatus,setShareStatus]=useState("");
 const locale=i18n.resolvedLanguage||i18n.language;
 const zh=/^zh(?:-|$)/i.test(locale),labels=shareLabels(locale);
 const copy=(a:string,b:string)=>zh?a:b;
 const location=useLocation();
 const friendId=new URLSearchParams(location.search).get("id");
 const isFriend=location.pathname.startsWith("/friend/live");
 const displayName=name||(isFriend&&friendId?getCrewFriend(friendId).name:t("guestTrial.aiFriend"));
 const returnCard=!failed&&turns!==undefined;
 const atMeteredLimit=metered&&expired&&!failed;
 const sentence=returnCard?recapSentence(turns):"";
 const share=async()=>{
  setShareStatus("");
  const url=publicShareUrl(isFriend?"friend":"teacher",locale);
  const text=sentence+"\n"+labels.invite;
  const result=await nativeShare({text,url});
  if(result==="unsupported"){
   setShareStatus(await copyShareLink(text+"\n"+url)?labels.copied:labels.error);
  }
 };
 if(failed&&onRetry)return <section className="guest-trial-finish is-interrupted" role="region" aria-labelledby="guest-trial-finish-title">
  <h2 id="guest-trial-finish-title" role="status">{t("guestTrial.interrupted")}</h2>
  <div className="guest-trial-finish-actions">
   <button className="btn" type="button" onClick={onRetry}>{t("voice:controls.reconnect")}</button>
  </div>
 </section>;
 return <section className={"guest-trial-finish"+(returnCard?" is-return":"")} data-target-language={returnCard?lang:undefined} role="region" aria-labelledby="guest-trial-finish-title">
  <div className="guest-trial-finish-icon" aria-hidden="true">✦</div>
  <h2 id="guest-trial-finish-title">{atMeteredLimit?t(quotaExhausted?(paid?"guestTrial.paidQuotaEnded":"guestTrial.freeQuotaEnded"):"guestTrial.meteredTimeEnded"):metered&&!failed?t("guestTrial.ended"):failed?t("guestTrial.interrupted"):expired?t("guestTrial.completeTitle",{name:displayName}):t("guestTrial.ended")}</h2>
  {!returnCard&&<p>{paid&&!failed?copy("本次通話已結束，實際扣除秒數請查看語音額度。","This call has ended. Check your voice credits for the actual time used."):failed?t("guestTrial.interruptedBody"):t("guestTrial.completeBody")}</p>}
  {returnCard&&<>
   {correction?<div className="guest-trial-recap" data-voice-takeaway="">
    <h3>{t("guestTrial.takeawayTitle")}</h3>
    <p>{t("guestTrial.takeawayOriginal")} <q dir="auto">{correction.original}</q></p>
    <p>{t("guestTrial.takeawayRephrased")} <strong dir="auto">{correction.corrected}</strong></p>
    <small dir="auto">{correction.explanation}</small>
    <TakeawayActions key={correction.corrected} phrase={correction} language={lang||"en"}/>
   </div>:correction===undefined&&sentence&&<div className="guest-trial-recap">
    <p>{t("guestTrial.recap",{name:displayName})} <q dir="auto">{sentence}</q></p>
    <button className="btn" type="button" onClick={()=>void share()}>{labels.share}</button>
    {shareStatus&&<small role="status">{shareStatus}</small>}
   </div>}
   {!atMeteredLimit&&<div className="guest-trial-tomorrow">
    <p>{t(correction?"guestTrial.takeawayNext":isFriend?"guestTrial.nextPhoto":"guestTrial.nextPractice",{name:displayName})}</p>
    <Link className="btn secondary" to={isFriend?"/":"/teacher"}>{t(isFriend?"nav.home":"guestTrial.teacher")}</Link>
   </div>}
  </>}
  <div className="guest-trial-finish-actions" aria-label={t("guestTrial.freeNextTitle")}>
   {exitTo&&<Link className="btn" replace to={exitTo}>{t("guestTrial.leave")}</Link>}
   {!exitTo&&atMeteredLimit&&<Link className="btn" replace to={isFriend?"/":"/learn"}>{t("guestTrial.leave")}</Link>}
   {(paid||atMeteredLimit)&&<Link className="btn secondary" to="/me/voice-credits">{t("guestTrial.viewVoiceCredits")}</Link>}
   {metered&&!expired&&onRetry&&<button type="button" className="btn" onClick={onRetry}>{t("guestTrial.start")}</button>}
   {!atMeteredLimit&&<><Link className={returnCard?"guest-trial-free-link":"btn"} to="/games?mode=friend">{t("guestTrial.freeGames")}</Link>
   <Link className={returnCard?"guest-trial-free-link":"btn secondary"} to="/teacher/vocabulary">{t("guestTrial.freeVocabulary")}</Link>
   <Link className={returnCard?"guest-trial-free-link":"btn secondary"} to="/fortune">{t("guestTrial.freeFortune")}</Link></>}
  </div>
 </section>;
}

function TakeawayActions({phrase,language}:{phrase:LearningFeedback;language:string}){
 const {t}=useTranslation("voice");
 const [saved,setSaved]=useState(false),[playing,setPlaying]=useState(false),[failed,setFailed]=useState(false);
 const listen=()=>{if(playing)return;setPlaying(true);void speakLearningText(phrase.corrected,language,{speed:"slow"}).catch(()=>{}).finally(()=>setPlaying(false))};
 const save=()=>{try{addDeckItem({category:"correction",originalText:phrase.corrected,translation:"",notes:phrase.original+" → "+phrase.explanation,language:normalizeLearningLanguage(language)});setSaved(true);setFailed(false)}catch{setFailed(true)}};
 return <><div className="guest-trial-upgrade-actions"><button type="button" disabled={playing} onClick={listen}>{t("callCaptions.listenSlow")}</button><button type="button" disabled={saved} onClick={save}>{t(saved?"learningFeedback.saved":"learningFeedback.save")}</button></div>{failed&&<small role="status">{t("learningFeedback.failed")}</small>}</>;
}
export function TeacherCallFinish({live,profile,language,retry,correction}:{live:{guestMode:boolean;guestExpired:boolean;state:string;guestMetered:boolean;quotaExhausted?:boolean;paidVoice:boolean;captionTurns:readonly RecapTurn[]};profile:{name:string};language:string;retry:()=>void;correction?:LearningFeedback|null}){
 return <GuestTrialFinish expired={live.guestExpired} failed={live.state==="error"} name={profile.name}
  onRetry={live.guestMode||live.paidVoice?retry:undefined} metered={live.guestMetered} paid={live.paidVoice} quotaExhausted={live.quotaExhausted}
  turns={live.captionTurns} lang={language} exitTo={live.guestMode?undefined:"/learn"} correction={correction}/>;
}

export function PostCallReturn({sentence,paid,name,lang,exitTo,correction}:{sentence:string;paid:boolean;name:string;lang:string;exitTo:string;correction?:LearningFeedback|null}){
 return <main className="session-shell"><GuestTrialFinish expired={false} failed={false} paid={paid} name={name} lang={lang} turns={[{input:sentence}]} exitTo={exitTo} correction={correction}/></main>;
}

export function usePostCallReturn(live:{captionTurns:readonly RecapTurn[];paidVoice:boolean},nameOrProfile:string|{name:string},langOrSettings:string|{targetLanguage:string},exitOrFortune:string|boolean,navigate:(to:string,options?:{replace?:boolean})=>void,selectCorrection?:()=>LearningFeedback|null){
 const [sentence,setSentence]=useState("");
 const [correction,setCorrection]=useState<LearningFeedback|null>();
 const name=typeof nameOrProfile==="string"?nameOrProfile:nameOrProfile.name,lang=typeof langOrSettings==="string"?langOrSettings:langOrSettings.targetLanguage,exitTo=typeof exitOrFortune==="string"?exitOrFortune:exitOrFortune?"/teacher/fortune":"/learn";
 const finish=(preserve:boolean)=>{const next=!preserve&&recapSentence(live.captionTurns);if(next){setSentence(next);if(selectCorrection)setCorrection(selectCorrection())}else navigate(exitTo,{replace:true})};
 return [sentence?<PostCallReturn sentence={sentence} paid={live.paidVoice} name={name} lang={lang} exitTo={exitTo} correction={correction}/>:null,finish] as const;
}
