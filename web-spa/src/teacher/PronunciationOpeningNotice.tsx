import {useTranslation} from "react-i18next";
import type {ReturnTypeOfLive} from "../live/types";

type OpeningProgress=ReturnTypeOfLive["openingProgress"];
export function PronunciationOpeningNotice({progress,hasPassage,onRetry,onContinue}:{
 progress:OpeningProgress;hasPassage:boolean;onRetry:()=>boolean;onContinue:()=>boolean;
}){
 const {t}=useTranslation("teacher");
 if(progress==="idle"||progress==="article-waiting"||progress==="spoken")return null;
 const keys:Record<Exclude<OpeningProgress,"idle"|"article-waiting"|"spoken">,string>={
  "voice-preparing":"preparingVoice",slow:"slow","article-slow":"articleSlow",
  retrying:"retrying","article-timeout":"articleTimeout",
  "audio-timeout":"audioTimeout",skipped:"skipped"
 };
 const finished=progress==="article-timeout"||progress==="audio-timeout";
 const offerActions=progress!=="voice-preparing"&&progress!=="skipped";
 return <div className="pronunciation-opening-notice" data-testid="pronunciation-opening-notice"
   data-phase={progress} role={finished?"alert":"status"} aria-live="polite">
  <p>{t("pronOpening."+keys[progress])}</p>
  {offerActions&&<div className="pronunciation-opening-actions">
    <button type="button" onClick={()=>onRetry()}>{t("pronOpening.retry")}</button>
    {hasPassage&&<button type="button" onClick={()=>onContinue()}>{t("pronOpening.startReading")}</button>}
   </div>}
 </div>;
}
