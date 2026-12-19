import {useState} from "react";
import {useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import {friendStarterTopics,targetStarterPhrase} from "./targetStarters";
import "./friendPrecallStarter.css";

type Intent=ReturnType<typeof friendStarterTopics>[number];
type Friend={id:string;name:string};

export function topicOpening(topic?:string){
 return topic?"Start a natural discussion of this app-selected topic, without speaking on behalf of the learner: "+topic:"";
}

function FriendPrecallStarter({phrase,intent,targetCode,name,onNext,onStart}:{phrase:string;intent:Intent;targetCode:string;name:string;onNext:()=>void;onStart:()=>void}){
 const {t,i18n}=useTranslation(["friends","common","voice"]);
 const uiCode=(i18n.language||i18n.resolvedLanguage||"").split("-")[0].toLowerCase();
 return <section className="friend-precall-starter" aria-label={t("precallStarter.heading")}>
  <div className="friend-precall-starter-head">
   <strong>{t("precallStarter.heading")}</strong>
   <button type="button" onClick={onNext}>{t("precallStarter.another")}</button>
  </div>
  <div aria-live="polite" aria-atomic="true">
   <button className="friend-precall-phrase" type="button" onClick={onStart} lang={targetCode}>{phrase}</button>
   {uiCode!==targetCode&&<small>{t("textStarters.meaning."+intent,{name})}</small>}
   <small>{t("voice:friendLive.footnote")}</small>
  </div>
 </section>;
}

/** The suggested line is optional learner help, never dialogue for the friend. */
export function useFriendPrecallStarter(friend:Friend,language:string,eligible:boolean){
 const [selected,setSelected]=useState<Intent>();
 const navigate=useNavigate();
 const [cardStart,setCardStart]=useState(false);
 const gateProps={friendName:friend.name,onTextFallback:()=>navigate("?text=1&id="+encodeURIComponent(friend.id)),autoStart:eligible&&cardStart?()=>{setCardStart(false);return true}:undefined};
 if(!eligible)return {card:null,gateProps};
 const topics=friendStarterTopics(friend.id);
 const intent=selected&&topics.includes(selected)?selected:topics[0];
 const target=TARGET_LANGUAGES.find(item=>item.value===language||item.code===language)||TARGET_LANGUAGES[0];
 const phrase=targetStarterPhrase(target.code,intent,friend.name);
 return {gateProps,card:<FriendPrecallStarter phrase={phrase} intent={intent} targetCode={target.code} name={friend.name} onStart={()=>setCardStart(true)}
  onNext={()=>setSelected(current=>topics[(topics.indexOf(current&&topics.includes(current)?current:topics[0])+1)%topics.length])}/>};
}
