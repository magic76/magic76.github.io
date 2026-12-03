import {useEffect,useState,type ReactNode} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {checkAdminLiveAccess} from "../live/adminLiveModel";
import {geminiKey} from "../lib/runtime";

// Only this explicit experiment entry checks the existing server-owned admin capability.
export function FriendCanvasGate({children}:{children:ReactNode}){
 const {i18n}=useTranslation();const zh=i18n.language.startsWith("zh");
 const [access,setAccess]=useState<"pending"|"allowed"|"denied">("pending");
 useEffect(()=>{
  const abort=new AbortController();
  void checkAdminLiveAccess(abort.signal).then(ok=>{if(!abort.signal.aborted)setAccess(ok?"allowed":"denied")});
  return()=>abort.abort();
 },[]);
 if(access==="allowed"&&geminiKey())return <>{children}</>;
 return <main className="session-shell"><p role="status">{access==="pending"?(zh?"正在驗證管理員權限…":"Checking admin access…"):access==="denied"?(zh?"此實驗僅開放管理員。":"Admin experiment only."):(zh?"請先在設定中加入自己的 Gemini API Key。":"Add your own Gemini API key in settings first.")}</p>
  {access!=="pending"&&<Link to="/chat">{zh?"返回聊天":"Back to chat"}</Link>}
 </main>;
}
