import {useEffect,useMemo,useState} from "react";
import {useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useRouteNamespace} from "../i18n/useRouteNamespace";
import {fetchAccountSession,getAssessmentMemberId} from "../lib/accountSession";
import {useAssessmentAccount} from "../teacher/useAssessmentAccount";
import {normalizeCustomScenario,CUSTOM_SCENARIO_PATH} from "../teacher/customScenario";
import {HOME_PHOTO_ROUTE,stageHomePhoto} from "./homePhotoHandoff";
import {photoFile,readPhoto,type PagePhoto} from "./photoNoteMedia";
import type {Saved} from "./photoNotePending";
import "./homeSavedNote.css";

function parseSaved(record:string):Saved|null{
 try{
  const row=JSON.parse(record) as Saved|null;
  return row&&typeof row.owner==="string"&&typeof row.id==="string"&&typeof row.text==="string"&&Number.isFinite(row.createdAt)&&typeof row.photo==="boolean"?row:null;
 }catch{return null}
}
export function HomeSavedNote({record}:{record:string}){
 const {t,i18n}=useTranslation("photoNoteClass"),navigate=useNavigate();
 const stringsReady=useRouteNamespace("photoNoteClass");
 const {account}=useAssessmentAccount(),memberId=account?.user?.id||null;
 const saved=useMemo(()=>parseSaved(record),[record]);
 const ownSaved=memberId&&saved?.owner===memberId&&getAssessmentMemberId()===memberId?saved:null;
 const [loaded,setLoaded]=useState<{owner:string;photo:PagePhoto}|null>(null);
 const ownPhoto=ownSaved&&loaded?.owner===memberId&&loaded.photo.id===ownSaved.id?loaded.photo:null;
 useEffect(()=>{
  const refresh=()=>{void fetchAccountSession({fresh:true}).catch(()=>{})};
  window.addEventListener("focus",refresh);return()=>window.removeEventListener("focus",refresh);
 },[]);
 useEffect(()=>{
  let active=true;
  setLoaded(null);
  if(!ownSaved?.photo)return;
  const {owner,id}=ownSaved;
  void readPhoto(owner,id).then(photo=>{if(active&&photo&&getAssessmentMemberId()===owner)setLoaded({owner,photo})}).catch(()=>{});
  return()=>{active=false};
 },[ownSaved]);
 function studySaved(){
  if(!ownSaved||getAssessmentMemberId()!==ownSaved.owner)return;
  if(ownSaved.photo){
   if(!ownPhoto)return;
   try{
    const file=photoFile(ownSaved.owner,ownPhoto);
    const homePhotoId=stageHomePhoto(file,ownSaved.text?{owner:ownSaved.owner,text:ownSaved.text}:undefined);
    navigate(HOME_PHOTO_ROUTE,{state:{homePhotoId,portalMode:"free",startVoice:true}});
   }catch{/* A missing local image cannot start a photo lesson. */}
  }else navigate(CUSTOM_SCENARIO_PATH,{state:{customScenario:normalizeCustomScenario(ownSaved.text),startVoice:true}});
 }
 if(!stringsReady||!ownSaved)return null;
 return <article className="photo-note-class-saved"><div className="photo-note-class-saved-polaroid">{ownPhoto&&<img src={ownPhoto.preview} alt=""/>}<p>{ownSaved.text||t("photoOnly")}</p><small>{new Date(ownSaved.createdAt).toLocaleDateString(i18n.language)}</small></div><div className="photo-note-class-saved-text"><strong>{ownSaved.text||t("photoOnly")}</strong><small>{new Date(ownSaved.createdAt).toLocaleDateString(i18n.language)}</small></div><button type="button" className="btn" disabled={ownSaved.photo&&!ownPhoto} onClick={studySaved}>{t("continue")}</button></article>;
}
