import {useEffect} from "react";
import {geminiKey} from "../lib/runtime";
import {startAuxiliarySession,stopAuxiliarySession} from "./secondLiveProvider";
export function useAuxiliaryLiveSession(active:boolean,textMode:boolean,guestToken?:string){
 useEffect(()=>{if(!active||textMode||(!guestToken&&!geminiKey()))return;startAuxiliarySession(guestToken);return stopAuxiliarySession},[active,textMode,guestToken]);
}
