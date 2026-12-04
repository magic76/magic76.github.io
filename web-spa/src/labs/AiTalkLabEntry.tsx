import {fetchAdminDisplayAccess} from "../lib/adminDisplayAccess";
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
   fetchAdminDisplayAccess(),
   fetchGuestTrialConfig()
  ]).then(([data,config])=>{if(!controller.signal.aborted)setState(old=>({...old,admin:data,guest:config.enabled&&config.discussionSeconds===180,checking:false}))})
   .catch(()=>{if(!controller.signal.aborted)setState(old=>({...old,checking:false}))});
  return()=>{controller.abort();window.removeEventListener(GEMINI_KEY_CHANGED_EVENT,refreshKey);window.removeEventListener("storage",refreshKey)};
 },[]);
 return {...state,allowed:state.admin||state.guest||state.key};
}
export function AiTalkLabEntry({locale}:{locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 return <Link className="crew-section-card crew-learn-tool" to="/lab/ai-talk">
  <span className="crew-section-card-icon"><Icon name="messages-square"/></span>
  <span className="crew-section-card-copy"><strong>{zh?"雙 AI 對談":ja?"2人のAIと会話":"Dual AI conversation"}</strong><small>{zh?"先聽，再加入對話":ja?"聞いてから会話に参加":"Listen, then join the conversation"}</small></span>
 </Link>;
}
