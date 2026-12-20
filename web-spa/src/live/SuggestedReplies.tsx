import {useEffect,useRef,useState} from "react";
import {useTranslation} from "react-i18next";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import {speakLearningText} from "../teacher/learningSpeech";
import type {SuggestedReply} from "./suggestReplies";
import "./suggestedReplies.css";

export function SuggestedReplies({groups,enabled,language}:{groups:SuggestedReply[][];enabled:boolean;language:string}){
 const {t}=useTranslation("voice");
 const scrollRef=useRef<HTMLDivElement>(null);
 const [speakingKey,setSpeakingKey]=useState<string|null>(null);
 const lang=TARGET_LANGUAGES.find(item=>item.value===language||item.code===language)?.code||"en";
 const previewReply=(key:string,text:string)=>{setSpeakingKey(key);void speakLearningText(text,lang,{speed:"slow"}).catch(()=>{}).finally(()=>setSpeakingKey(cur=>cur===key?null:cur))};
 useEffect(()=>{
  if(!enabled||groups.length===0)return;
  const element=scrollRef.current;
  if(element)element.scrollTo({top:element.scrollHeight,behavior:"smooth"});
 },[groups,enabled]);
 if(!enabled||groups.length===0)return null;
 return <section className="live-suggest" aria-label={t("suggestReplies.label")}>
  <div className="live-suggest-history" ref={scrollRef}>
   {groups.map((group,groupIndex)=><div className="live-suggest-group" key={groupIndex}>
    {group.map((reply,index)=>{const key=groupIndex+"-"+index;return <p className="live-suggest-item" key={index}><span className="live-suggest-index">{index===0?"⚡":index+1+"."}</span><span><strong lang={lang}>{reply.text}</strong><small>{reply.translation}</small></span><button type="button" className={"live-suggest-speak"+(speakingKey===key?" is-playing":"")} disabled={!!speakingKey} aria-label={t("callCaptions.listenSlow")} onClick={()=>previewReply(key,reply.text)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg></button></p>})}
   </div>)}
  </div>
 </section>;
}
