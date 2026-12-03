import {useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {learningLanguageCode} from "./learningLanguages";
import {addDeckItem,readLearningDeck,type DeckCategory} from "./learningDeck";
type StudyView="vocabulary"|"phrasebook"|"listening"|"word-building"|"review";
export function LearningStudyNav({active}:{active:StudyView}){
 const {t,i18n}=useTranslation("teacher"),zh=(i18n.resolvedLanguage||"en").startsWith("zh"),ja=(i18n.resolvedLanguage||"en").startsWith("ja");
 const tabs:{id:StudyView;to:string;label:string}[]=[
  {id:"vocabulary",to:"/teacher/vocabulary",label:t("learn.vocab")},
  {id:"phrasebook",to:"/teacher/phrasebook",label:t("learn.phrases")},
  {id:"word-building",to:"/teacher/phrasebook?view=word-building",label:zh?"單字拆解":ja?"単語の成り立ち":"Word building"},
  {id:"review",to:"/teacher/phrasebook?view=review",label:zh?"收藏複習":ja?"保存・復習":"Saved review"}
 ];
 return <nav aria-label={zh?"自主練習":ja?"自主学習":"Self-study"} className="actions" style={{display:"flex",flexWrap:"wrap",gap:8}}>{tabs.map(tab=><Link key={tab.id} to={tab.to} className={"btn small "+(active===tab.id?"primary":"secondary")} aria-current={active===tab.id?"page":undefined}>{tab.label}</Link>)}</nav>;
}
export function SaveStudyItem({text,translation="",notes="",language,category,label}:{text:string;translation?:string;notes?:string;language:string;category:DeckCategory;label?:string}){
 const {t,i18n}=useTranslation("teacher"),zh=(i18n.resolvedLanguage||"en").startsWith("zh"),ja=(i18n.resolvedLanguage||"en").startsWith("ja");
 const [status,setStatus]=useState<"idle"|"saved"|"error"|"full">("idle");
 function save(){
  try{
   const existing=readLearningDeck();
   const code=learningLanguageCode(language),normalized=text.trim().toLowerCase();
   if(!existing.some(item=>(item.language?learningLanguageCode(item.language):"en")===code&&item.originalText.trim().toLowerCase()===normalized)){
    // Keep existing review history and notes intact; do not evict old cards at capacity.
    if(existing.length>=200){setStatus("full");return}
    addDeckItem({category,originalText:text,translation,notes,language});
   }
   setStatus("saved");
  }catch{setStatus("error")}
 }
 return <span><button type="button" className="btn secondary small" disabled={status==="saved"} onClick={save}>{status==="saved"?t("vocabulary.saved"):label||t("phrasebook.save")}</button>{status==="full"&&<small role="status">{zh?"收藏已滿（200 項），既有資料保留。":ja?"保存上限（200件）です。既存の項目は保持されます。":"Collection full (200 items). Existing items were kept."}</small>}{status==="error"&&<small role="alert">{zh?"收藏失敗，請重試。":ja?"保存できませんでした。もう一度お試しください。":"Could not save. Please retry."}</small>}</span>;
}
