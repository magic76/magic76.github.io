import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {Icon} from "../components/Icon";
export function useAiTalkLabAccess(){
 const [allowed,setAllowed]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  void fetch("/api/usage/admin",{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(async r=>r.ok?(await r.json() as {admin?:boolean}):null)
   .then(data=>{if(!controller.signal.aborted)setAllowed(data?.admin===true)})
   .catch(()=>{if(!controller.signal.aborted)setAllowed(false)});
  return()=>controller.abort();
 },[]);
 return allowed;
}
export function AiTalkLabEntry({allowed,locale}:{allowed:boolean;locale:string}){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 return allowed?<Link className="crew-section-card crew-learn-tool" to="/lab/ai-talk">
  <span className="crew-section-card-icon"><Icon name="chat"/></span>
  <span className="crew-section-card-copy"><strong>{zh?"你來評評理":ja?"あなたはどう思う？":"What do you think?"}</strong><small>{zh?"雙 AI 討論 · 英文口說":ja?"2人のAIと英語で意見交換":"Discuss different opinions in English"}</small></span>
 </Link>:null;
}
