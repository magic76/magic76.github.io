import {useEffect} from "react";
import {geminiKey} from "../lib/runtime";
import {startAuxiliarySession,stopAuxiliarySession} from "./secondLiveProvider";
export function useAuxiliaryLiveSession(active:boolean,textMode:boolean,teacherTurnMode=false){
 useEffect(()=>{if(!active||textMode||!geminiKey())return;startAuxiliarySession(teacherTurnMode);return stopAuxiliarySession},[active,textMode,teacherTurnMode]);
}
