import {useState} from "react";
import {useTranslation} from "react-i18next";
import type {ReturnTypeOfLive} from "./types";

/** Ordinary conversational modes share one explicit-activity socket. */
export function useCallSpeechMode(available:boolean){
 const {t}=useTranslation("voice");
 const [selected,setSelected]=useState(true),manual=available&&selected;
 const change=(live:ReturnTypeOfLive,next:boolean)=>{if(!available||next===selected||!live.setAutomaticSpeaking(!next))return false;setSelected(next);return true};
 const transport={manualSpeaking:available,automaticSpeaking:available?!manual:undefined};
 const switcher=(live:ReturnTypeOfLive)=>available&&live.micEnabled&&(live.state==="listening"||live.state==="speaking")?(next:boolean)=>change(live,next):undefined;
 const status=(live:ReturnTypeOfLive,waitingLabel?:string)=>manual&&live.micEnabled&&(live.state==="listening"||live.state==="speaking")&&!live.openingProtected&&!live.muted&&!["recovering","no-transcript","no-reply"].includes(live.voicePhase)
  ?live.readingPhase==="reading"?t("controls.manualFinish"):live.readingPhase==="reviewing"||live.state==="speaking"?waitingLabel||t("controls.manualWaiting"):t("controls.manualStart"):"";
 const blocked=(live:ReturnTypeOfLive)=>available&&(live.openingProtected||live.readingPhase!=="ready"||live.state==="speaking");
 return {available,manual,status,blocked,transport,switcher};
}
