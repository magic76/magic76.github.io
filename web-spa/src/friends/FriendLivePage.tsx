import {lazy,useEffect,useState} from "react";
import {Navigate,useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {fetchShortsPost,type ShortPost} from "../teacher/shortsFeed";
import {FriendLiveConversation} from "./FriendLiveConversation";
import {FriendGuestTextFallback} from "./FriendGuestTextFallback";
import {FriendCanvasGate} from "./FriendCanvasGate";
const CustomFriendCallPage=lazy(()=>import("../souls/CustomFriendCallPage"));
const TimeMirrorCallPage=lazy(()=>import("../souls/TimeMirrorCallPage"));
export function FriendLivePage(){
 const [params]=useSearchParams();
 if(params.get("canvas")==="1"&&params.get("theater")==="1")return <Navigate to="/explore" replace/>;
 if(params.get("text")==="1"&&!params.has("custom"))return <FriendGuestTextFallback/>;
 if(params.get("custom")==="1"&&params.get("mirror")==="1")return <TimeMirrorCallPage/>;
 return params.get("custom")==="1"?<CustomFriendCallPage/>:<StandardFriendLivePage/>;
}
function StandardFriendLivePage(){
 const {t}=useTranslation("voice");const [params]=useSearchParams();
 const postId=params.get("post"),friendId=params.get("id");
 const lookupKey=String(friendId||"")+"::"+String(postId||"");
 const [lookup,setLookup]=useState<{key:string;post:ShortPost|null}|null>(null);
 useEffect(()=>{
  if(!postId)return;
  const abort=new AbortController();
  fetchShortsPost(postId,friendId||"",abort.signal).then(found=>{
   if(!abort.signal.aborted)setLookup({key:lookupKey,post:found});
  }).catch(()=>{if(!abort.signal.aborted)setLookup({key:lookupKey,post:null})});
  return()=>abort.abort();
 },[postId,friendId,lookupKey]);
 if(postId&&(!lookup||lookup.key!==lookupKey))
  return <main className="session-shell"><p className="spa-loading" role="status">{t("friendLive.preparingPost")}</p></main>;
 if(params.get("canvas")==="1"&&!postId)return <FriendCanvasGate key={friendId}><FriendLiveConversation canvasEnabled shortsPost={null} postUnavailable={false}/></FriendCanvasGate>;
 return <FriendLiveConversation shortsPost={postId?lookup?.post||null:null} postUnavailable={Boolean(postId&&!lookup?.post)}/>;
}
