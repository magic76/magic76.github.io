import {useCallback,useEffect,useRef,useState} from "react";
import {geminiKey,type LiveTurn} from "../lib/runtime";
import {requestTeacherTurnAssist,suggestWithProvider} from "./secondLiveProvider";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import type {SuggestedReply} from "./suggestReplies";
const KEY="koolo_reply_hints";
type TranslationRow={kind:"text"|"message";value:string};
export type TeacherTurnAssist={translation?:TranslationRow;replies:SuggestedReply[]};
export const replyHintsLocked=(state:string)=>["connecting","listening","speaking"].includes(state);
export function useSuggestedReplies({allowed=true,language,nativeLanguage="zh-TW",combinedTranslation}:{allowed?:boolean;language:string;nativeLanguage?:string;combinedTranslation?:boolean}){
 const [enabled,setEnabled]=useState(()=>{try{return localStorage.getItem(KEY)!=="off"}catch{return true}});
 const [groups,setGroups]=useState<SuggestedReply[][]>([]);
 const [unavailable]=useState(false);
 const version=useRef(0),epoch=useRef(0);
 const [assists,setAssists]=useState<ReadonlyMap<string,TeacherTurnAssist>>(()=>new Map());
 const requestedTurns=useRef(new Set<string>());
 const activeRef=useRef(enabled&&allowed);
 activeRef.current=enabled&&allowed;
 const clear=useCallback(()=>{version.current++;setGroups([])},[]);
 const reset=useCallback(()=>{clear();epoch.current++;requestedTurns.current.clear();setAssists(new Map())},[clear]);
 const invalidate=useCallback(()=>{epoch.current++;version.current++},[]);
 useEffect(()=>{reset();return invalidate},[language,nativeLanguage,reset,invalidate]);
 const updateAssist=useCallback((id:string,value:TeacherTurnAssist)=>setAssists(previous=>new Map(previous).set(id,value)),[]);
 const toggle=useCallback(()=>{setEnabled(value=>{const next=!value;try{localStorage.setItem(KEY,next?"on":"off")}catch{}if(!next)clear();return next})},[clear]);
 const onInputSpeech=useCallback(()=>{clear()},[clear]);
 const generate=useCallback((turns:LiveTurn[])=>{
  if(combinedTranslation!==undefined){
   const latest=turns.at(-1),id=latest?.id,output=latest?.output?.trim()||"";
   const source=TARGET_LANGUAGES.find(item=>item.value===language||item.code===language)?.code||"en";
   const translate=combinedTranslation&&source!==nativeLanguage.split("-")[0],suggest=activeRef.current;
   if(!id||!output||!geminiKey()||!translate&&!suggest||requestedTurns.current.has(id))return;
   requestedTurns.current.add(id);const scope=epoch.current;
   updateAssist(id,{translation:translate?{kind:"message",value:"translating"}:undefined,replies:[]});
   void requestTeacherTurnAssist(turns,language,nativeLanguage,translate,suggest).then(result=>{
    if(epoch.current!==scope)return;
    updateAssist(id,{translation:translate?(result.translation?{kind:"text",value:result.translation}:{kind:"message",value:"translateFailed"}):undefined,replies:result.replies});
   }).catch(()=>{if(epoch.current===scope)updateAssist(id,{translation:translate?{kind:"message",value:"translateFailed"}:undefined,replies:[]})});
   return;
  }
  if(!activeRef.current)return;
  clear();
  const current=version.current;
  void suggestWithProvider(turns,language,nativeLanguage).then(next=>{
   if(version.current===current&&activeRef.current&&next.length>0)setGroups([next]);
  }).catch(()=>{});
 },[language,nativeLanguage,combinedTranslation,clear,updateAssist]);
 return {enabled:enabled&&allowed,groups,unavailable,clear,reset,onInputSpeech,toggle,generate,assists:combinedTranslation!==undefined&&geminiKey()?assists:undefined};
}
