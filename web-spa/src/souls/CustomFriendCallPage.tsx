import {useEffect,useState} from "react";
import {Navigate,useLocation,useNavigate} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {CUSTOM_FRIEND_KIND,get,type Soul} from "./soulData";
import {SoulChat} from "./SoulChat";

/** Only an opaque local identifier travels in history state; never put persona data in the URL. */
export default function CustomFriendCallPage(){
 const {state}=useLocation(),navigate=useNavigate(),{i18n}=useTranslation();
 const id=(state as {customFriendId?:unknown}|null)?.customFriendId;
 const en=i18n.language!=="zh-TW"&&i18n.language!=="zh-CN";
 const [result,setResult]=useState<{id:string;soul:Soul|null}|null>(null);
 useEffect(()=>{
  if(typeof id!=="string"||!/^[0-9a-f-]{36}$/i.test(id))return;
  let active=true;
  void get(id).then(soul=>{if(active)setResult({id,soul:soul?.kind===CUSTOM_FRIEND_KIND?soul:null})}).catch(()=>{if(active)setResult({id,soul:null})});
  return()=>{active=false};
 },[id]);
 if(typeof id!=="string"||!/^[0-9a-f-]{36}$/i.test(id))return <Navigate to="/chat?custom=1" replace/>;
 if(result?.id!==id)return <main className="session-shell"><p role="status">{en?"Preparing character…":"準備角色中…"}</p></main>;
 if(!result.soul)return <Navigate to="/chat?custom=1" replace/>;
 // Memories are persisted by SoulChat; the next call reloads the local character.
 return <SoulChat key={id} soul={result.soul} en={en} custom onChange={()=>{}} onReturn={()=>navigate("/chat?custom=1",{replace:true})}/>;
}
