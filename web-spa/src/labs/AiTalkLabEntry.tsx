import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {Icon} from "../components/Icon";
import {fetchGuestTrialConfig} from "../lib/guestTrial";
import {geminiKey,GEMINI_KEY_CHANGED_EVENT} from "../lib/runtime";
export function useAiTalkAvailability(){
 const [state,setState]=useState({admin:false,guest:false,key:false,checking:true});
 useEffect(()=>{
  const controller=new AbortController();
  const refreshKey=()=>{let key=false;try{key=Boolean(geminiKey())}catch{/* unavailable storage */}setState(old=>({...old,key}))};
  refreshKey();
  window.addEventListener(GEMINI_KEY_CHANGED_EVENT,refreshKey);window.addEventListener("storage",refreshKey);
  void Promise.all([
   fetch("/api/usage/admin",{credentials:"same-origin",cache:"no-store",signal:controller.signal}).then(async r=>r.ok?(await r.json() as {admin?:boolean}):null).catch(()=>null),
   fetchGuestTrialConfig()
  ]).then(([data,config])=>{if(!controller.signal.aborted)setState(old=>({...old,admin:data?.admin===true,guest:config.enabled&&config.discussionSeconds===180,checking:false}))})
   .catch(()=>{if(!controller.signal.aborted)setState(old=>({...old,checking:false}))});
  return()=>{controller.abort();window.removeEventListener(GEMINI_KEY_CHANGED_EVENT,refreshKey);window.removeEventListener("storage",refreshKey)};
 },[]);
 return {...state,allowed:state.admin||state.guest||state.key};
}
export function useAiTalkLabAccess(){return useAiTalkAvailability().allowed}
export function AiTalkLabEntry({allowed,locale}:{allowed:boolean;locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 return allowed?<Link className="crew-section-card crew-learn-tool" to="/lab/ai-talk">
  <span className="crew-section-card-icon"><Icon name="chat"/></span>
  <span className="crew-section-card-copy"><strong>{zh?"你來評評理":ja?"あなたはどう思う？":"What do you think?"}</strong><small>{zh?"雙 AI 討論 · 英文口說":ja?"2人のAIと英語で意見交換":"Discuss different opinions in English"}</small></span>
 </Link>:null;
}
