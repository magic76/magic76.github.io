import {useCallback,useEffect,useRef,useState} from "react";
import {geminiKey,type LiveTurn} from "../lib/runtime";
import {requestTeacherTurnAssist,suggestWithProvider} from "./secondLiveProvider";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import type {SuggestedReply} from "./suggestReplies";
const KEY="koolo_reply_hints";
type TranslationRow={kind:"text"|"message";value:string};
export const replyHintsLocked=(state:string)=>["connecting","listening","speaking"].includes(state);
export function useSuggestedReplies({allowed=true,language,nativeLanguage="zh-TW",combinedTranslation}:{allowed?:boolean;language:string;nativeLanguage?:string;combinedTranslation?:boolean}){
 const [enabled,setEnabled]=useState(()=>{try{return localStorage.getItem(KEY)!=="off"}catch{return true}});
 const [groups,setGroups]=useState<SuggestedReply[][]>([]);
 const [unavailable]=useState(false);
 const version=useRef(0),epoch=useRef(0);
 const [translations,setTranslations]=useState<ReadonlyMap<string,TranslationRow[]>>(()=>new Map());
 const activeRef=useRef(enabled&&allowed);
 activeRef.current=enabled&&allowed;
 const clear=useCallback(()=>{version.current++;setGroups([])},[]);
 const reset=useCallback(()=>{clear();epoch.current++;setTranslations(new Map())},[clear]);
 const invalidate=useCallback(()=>{epoch.current++;version.current++},[]);
 useEffect(()=>{reset();return invalidate},[language,nativeLanguage,reset,invalidate]);
 const updateTranslation=useCallback((output:string,row:TranslationRow)=>setTranslations(previous=>new Map(previous).set(output,[row])),[]);
 const toggle=useCallback(()=>{setEnabled(value=>{const next=!value;try{localStorage.setItem(KEY,next?"on":"off")}catch{}if(!next)clear();return next})},[clear]);
 const onInputSpeech=useCallback(()=>{clear()},[clear]);
 const generate=useCallback((turns:LiveTurn[])=>{
  if(combinedTranslation!==undefined){
   const output=turns.at(-1)?.output?.trim()||"";
   const source=TARGET_LANGUAGES.find(item=>item.value===language||item.code===language)?.code||"en";
   const translate=combinedTranslation&&source!==nativeLanguage.split("-")[0],suggest=activeRef.current;
   if(!output||!translate&&!suggest)return;
   clear();const current=version.current,scope=epoch.current;
   if(translate)updateTranslation(output,{kind:"message",value:"translating"});
   void requestTeacherTurnAssist(turns,language,nativeLanguage,translate,suggest).then(result=>{
    if(epoch.current!==scope)return;
    if(translate)updateTranslation(output,result.translation?{kind:"text",value:result.translation}:{kind:"message",value:"translateFailed"});
    if(version.current===current&&activeRef.current&&result.replies.length>0)setGroups([result.replies]);
   }).catch(()=>{if(translate&&epoch.current===scope)updateTranslation(output,{kind:"message",value:"translateFailed"})});
   return;
  }
  if(!activeRef.current)return;
  clear();
  const current=version.current;
  void suggestWithProvider(turns,language,nativeLanguage).then(next=>{
   if(version.current===current&&activeRef.current&&next.length>0)setGroups([next]);
  }).catch(()=>{});
 },[language,nativeLanguage,combinedTranslation,clear,updateTranslation]);
 return {enabled:enabled&&allowed,groups,unavailable,clear,reset,onInputSpeech,toggle,generate,translations:combinedTranslation!==undefined&&geminiKey()?translations:undefined};
}
