import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {Icon} from "../components/Icon";
import {Arrow} from "../components/Arrow";
export function AiTalkLabEntry({en=false}:{en?:boolean}){
 const [allowed,setAllowed]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  void fetch("/api/usage/admin",{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(async r=>r.ok?(await r.json() as {admin?:boolean}):null)
   .then(data=>{if(!controller.signal.aborted)setAllowed(data?.admin===true)})
   .catch(()=>{if(!controller.signal.aborted)setAllowed(false)});
  return()=>controller.abort();
 },[]);
 return allowed?<Link className="crew-section-card ai-talk-learn-entry" to="/lab/ai-talk">
  <span className="crew-section-card-icon"><Icon name="chat"/></span>
  <span className="crew-section-card-copy"><strong>{en?"What do you think?":"你來評評理"}</strong><small>{en?"Two AI voices, different opinions. Join the English conversation.":"兩位 AI、不同觀點。聽完他們的意見，再用英文分享你的想法。"}</small></span>
  <Arrow className="crew-section-arrow"/>
 </Link>:null;
}
