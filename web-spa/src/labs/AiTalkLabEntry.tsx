import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
export function AiTalkLabEntry(){
 const [allowed,setAllowed]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  void fetch("/api/usage/admin",{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(async r=>r.ok?(await r.json() as {admin?:boolean}):null)
   .then(data=>{if(!controller.signal.aborted)setAllowed(data?.admin===true)})
   .catch(()=>{if(!controller.signal.aborted)setAllowed(false)});
  return()=>controller.abort();
 },[]);
 return allowed?<Link className="btn secondary" to="/lab/ai-talk">AI 雙人對談實驗室 · BYOK</Link>:null;
}
