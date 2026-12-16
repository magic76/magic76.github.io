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
export function recapSentence(turns:readonly RecapTurn[]):string{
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
export function GuestTrialFinish({expired,failed,name,onRetry,metered=false,paid=false,turns,lang,exitTo}:{expired:boolean;failed:boolean;name?:string;onRetry?:()=>void;metered?:boolean;paid?:boolean;turns?:readonly RecapTurn[];lang?:string;exitTo?:string}){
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
  <h2 id="guest-trial-finish-title">{metered&&!failed?t("guestTrial.ended"):failed?t("guestTrial.interrupted"):expired?t("guestTrial.completeTitle",{name:displayName}):t("guestTrial.ended")}</h2>
  {!returnCard&&<p>{paid&&!failed?copy("本次通話已結束，實際扣除秒數請查看語音額度。","This call has ended. Check your voice credits for the actual time used."):failed?t("guestTrial.interruptedBody"):t("guestTrial.completeBody")}</p>}
  {returnCard&&<>
   {sentence&&<div className="guest-trial-recap">
    <p>{t("guestTrial.recap",{name:displayName})} <q dir="auto">{sentence}</q></p>
    <button className="btn" type="button" onClick={()=>void share()}>{labels.share}</button>
    {shareStatus&&<small role="status">{shareStatus}</small>}
   </div>}
   <div className="guest-trial-tomorrow">
    <p>{t(isFriend?"guestTrial.nextPhoto":"guestTrial.nextPractice",{name:displayName})}</p>
    <Link className="btn secondary" to={isFriend?"/":"/teacher"}>{t(isFriend?"nav.home":"guestTrial.teacher")}</Link>
   </div>
  </>}
  <div className="guest-trial-finish-actions" aria-label={t("guestTrial.freeNextTitle")}>
   {exitTo&&<Link className="btn" replace to={exitTo}>{t("guestTrial.leave")}</Link>}
   {paid&&<Link className="btn secondary" to="/me/voice-credits">{copy("語音額度","Voice credits")}</Link>}
   {metered&&onRetry&&<button type="button" className="btn" onClick={onRetry}>{t("guestTrial.start")}</button>}
   <Link className={returnCard?"guest-trial-free-link":"btn"} to="/games?mode=friend">{t("guestTrial.freeGames")}</Link>
   <Link className={returnCard?"guest-trial-free-link":"btn secondary"} to="/teacher/vocabulary">{t("guestTrial.freeVocabulary")}</Link>
   <Link className={returnCard?"guest-trial-free-link":"btn secondary"} to="/fortune">{t("guestTrial.freeFortune")}</Link>
  </div>
 </section>;
}

export function PostCallReturn({sentence,paid,name,lang,exitTo}:{sentence:string;paid:boolean;name:string;lang:string;exitTo:string}){
 return <main className="session-shell"><GuestTrialFinish expired={false} failed={false} paid={paid} name={name} lang={lang} turns={[{input:sentence}]} exitTo={exitTo}/></main>;
}

export function usePostCallReturn(live:{captionTurns:readonly RecapTurn[];paidVoice:boolean},profile:{name:string},settings:{targetLanguage:string},fortune:boolean,navigate:(to:string,options?:{replace?:boolean})=>void){
 const [sentence,setSentence]=useState("");
 const finish=(preserve:boolean)=>{const next=!preserve&&recapSentence(live.captionTurns);if(next)setSentence(next);else navigate(fortune?"/teacher/fortune":"/learn",{replace:true})};
 return [sentence?<PostCallReturn sentence={sentence} paid={live.paidVoice} name={profile.name} lang={settings.targetLanguage} exitTo={fortune?"/teacher/fortune":"/learn"}/>:null,finish] as const;
}

export async function finishTeacherGuestCall(live:{stop:(deferReport:boolean,preserve:boolean)=>Promise<unknown>},preserve:boolean,course:boolean,finish:(preserve:boolean)=>void,navigate:(to:string)=>void){try{await live.stop(true,preserve)}finally{if(course)navigate("/learn");else finish(preserve)}}
