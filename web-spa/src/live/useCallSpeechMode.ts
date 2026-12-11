import {useState} from "react";
import {useTranslation} from "react-i18next";
import type {ReturnTypeOfLive} from "./types";

/** Conversational sessions share one explicit-activity socket. The ordinary UI policy is independent of mode availability. */
export function useCallSpeechMode(available:boolean,switchable=available){
 const {t}=useTranslation("voice");
 const [selected,setSelected]=useState(available),manual=switchable&&selected;
 const change=(live:ReturnTypeOfLive,next:boolean)=>{if(!switchable||next===selected||!live.setAutomaticSpeaking(!next))return false;setSelected(next);return true};
 const transport={manualSpeaking:switchable,automaticSpeaking:switchable?!manual:undefined};
 const switcher=(live:ReturnTypeOfLive)=>switchable?(next:boolean)=>live.micEnabled&&(live.state==="listening"||live.state==="speaking")&&change(live,next):undefined;
 const status=(live:ReturnTypeOfLive,waitingLabel?:string)=>manual&&live.micEnabled&&(live.state==="listening"||live.state==="speaking")&&!live.openingProtected&&!live.muted&&!["recovering","no-transcript","no-reply"].includes(live.voicePhase)
  ?live.readingPhase==="reading"?t("controls.manualFinish"):live.readingPhase==="reviewing"||live.state==="speaking"?waitingLabel||t("controls.manualWaiting"):t("controls.manualStart"):"";
 const blocked=(live:ReturnTypeOfLive)=>switchable&&(live.openingProtected||live.readingPhase!=="ready"||live.state==="speaking");
 return {available,manual,status,blocked,transport,switcher};
}
