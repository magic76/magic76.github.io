import {useEffect,useState} from "react";
import {Navigate,useLocation,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {readTimeMirror,clearTimeMirror} from "./timeMirrorSession";
import {SoulChat} from "./SoulChat";

export default function TimeMirrorCallPage(){
 const {state}=useLocation(),navigate=useNavigate(),{i18n}=useTranslation();
 const id=(state as {timeMirrorId?:unknown}|null)?.timeMirrorId;
 const [session]=useState(()=>readTimeMirror(id));
 useEffect(()=>{clearTimeMirror(id)},[id]);
 if(!session||session.soul.id!==id)return <Navigate to="/explore?mirror=1" replace/>;
 return <SoulChat key={session.soul.id} soul={session.soul} en={!i18n.language.startsWith("zh")} custom ephemeralSystem={session.system} mirrorMode={session.mode} mirrorReplyLanguage={session.replyLanguage} onChange={()=>{}} onReturn={()=>navigate("/explore?mirror=1",{replace:true})}/>;
}
