import {useEffect,useRef,useState,type FormEvent} from "react";
import {createPortal} from "react-dom";
import type {PictureEnglishLesson} from "./pictureEnglishTypes";
import {GUEST_TOKEN_ENDPOINT} from "../lib/guestTrial";
import {useGuestTextChallenge} from "../live/guestTextChallenge";
import {useGuestTextQuota} from "../live/guestTextQuota";

type Message={role:"user"|"assistant";text:string};
type Phase="checking"|"ready"|"starting"|"active"|"unavailable"|"error"|"exhausted";
const ENDPOINT=GUEST_TOKEN_ENDPOINT.replace(/\/token$/, "/duck-text");
export function DuckWorkersAiChat({lesson}:{lesson:PictureEnglishLesson}){
 const [open,setOpen]=useState(false);
 const [phase,setPhase]=useState<Phase>("checking");
 const [siteKey,setSiteKey]=useState("");
 const [sessionToken,setSessionToken]=useState("");
 const [messages,setMessages]=useState<Message[]>([]);
 const [draft,setDraft]=useState("");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const quota=useGuestTextQuota(()=>setPhase(current=>current==="exhausted"?"checking":current));
 const applyConfig=useRef(quota.applyConfig);applyConfig.current=quota.applyConfig;
 const getAuthTicket=useRef(quota.textAuthTicket);getAuthTicket.current=quota.textAuthTicket;
 const challenge=useGuestTextChallenge(true,phase,siteKey);
 useEffect(()=>{
  if(!open)return;
  const controller=new AbortController();
  void fetch(ENDPOINT,{cache:"no-store",signal:controller.signal}).then(async response=>{
   if(!response.ok)throw Error("Unavailable");
   const data=await response.json() as {enabled?:boolean;siteKey?:string;dailyLimit?:number;memberDailyLimit?:number;remaining?:number};
   if(controller.signal.aborted)return;
   if(data.enabled!==true||typeof data.siteKey!=="string"||!data.siteKey){setPhase("unavailable");return}
   setSiteKey(data.siteKey);
   const exhausted=await applyConfig.current(data,controller.signal);
   if(!controller.signal.aborted)setPhase(exhausted?"exhausted":"ready");
  }).catch(()=>{if(!controller.signal.aborted)setPhase("unavailable")});
  return()=>controller.abort();
 },[open,lesson.id]);
 async function startSession(){
  const challengeToken=await challenge.waitForChallenge();
  setPhase("starting");
  const authTicket=await getAuthTicket.current();
  const response=await fetch(ENDPOINT,{method:"POST",cache:"no-store",headers:{"content-type":"application/json"},body:JSON.stringify({action:"start",challengeToken,...(authTicket?{authTicket}:{})})});
  const data=await response.json() as {sessionToken?:string;remaining?:number;code?:string};
  if(!response.ok||!data.sessionToken){
   if(data.code==="DAILY_LIMIT"){quota.setRemaining(0);setPhase("exhausted")}
   else setPhase("ready");
   throw Error(data.code||"Could not start the chat");
  }
  setSessionToken(data.sessionToken);quota.setRemaining(data.remaining??null);setPhase("active");
  return {token:data.sessionToken,authTicket};
 }
 async function send(event:FormEvent){
  event.preventDefault();const text=draft.trim();
  if(!text||busy||phase==="unavailable"||phase==="exhausted")return;
  setDraft("");setError("");setBusy(true);
  const next=[...messages,{role:"user" as const,text}];
  setMessages(next);
  try{
   const grant=sessionToken?{token:sessionToken,authTicket:await getAuthTicket.current()}:await startSession();
   const response=await fetch(ENDPOINT,{method:"POST",cache:"no-store",headers:{"content-type":"application/json"},body:JSON.stringify({action:"send",sessionToken:grant.token,authTicket:grant.authTicket||undefined,system:`You are Duck, a friendly English tutor teaching “${lesson.word}”. Speak only in simple English. Ask one short follow-up question at a time. Correct the learner gently in one sentence, then continue. Stay on this lesson topic. Keep every reply under 45 words.`,messages:next.slice(-10)})});
   const data=await response.json() as {reply?:string;remaining?:number;code?:string};
   if(!response.ok||!data.reply)throw Error(data.code||"Reply unavailable");
   quota.setRemaining(data.remaining??null);setMessages(current=>[...current,{role:"assistant" as const,text:data.reply!}].slice(-20));
  }catch(reason){setError(reason instanceof Error?reason.message:"Please try again.");setMessages(current=>current.filter((_,index)=>index!==current.length-1))}
  finally{setBusy(false)}
 }
 return <>{!open&&<button type="button" className="duck-show-teacher-cta" style={{display:"block",width:"100%"}} onClick={()=>setOpen(true)}>🦆 {lesson.word} · 跟小鴨英文聊兩句</button>}
 {open&&createPortal(<div style={{position:"fixed",inset:0,zIndex:2147483000,display:"grid",placeItems:"center",padding:"12px",background:"#15132666"}}>
  <div role="dialog" aria-modal="true" aria-label="English chat with Duck" style={{boxSizing:"border-box",width:"min(100%,600px)",height:"min(760px,100%)",minHeight:0,display:"flex",flexDirection:"column",padding:"16px",background:"var(--surface,#fff)",borderRadius:"18px",boxShadow:"0 16px 50px #0005"}}>
   <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"12px",flex:"none"}}><strong>🦆 Chat about {lesson.word}</strong><button type="button" onClick={()=>setOpen(false)} aria-label="Close" style={{width:"44px",height:"44px",flex:"none"}}>×</button></header>
   <div aria-live="polite" style={{flex:1,minHeight:0,overflow:"auto",padding:"12px 0"}}>
    {messages.length===0&&<p style={{padding:"12px",borderRadius:"12px",background:"var(--accent-soft,#f1edff)"}}>Hi! I’m Duck. Try making a sentence with “{lesson.word}”, and I’ll help you make it sound natural.</p>}
    {messages.map((message,index)=><p key={index} style={{textAlign:message.role==="user"?"right":"left"}}><span>{message.text}</span></p>)}
    {phase==="checking"&&<p>Connecting…</p>}{phase==="starting"&&<p>Verifying…</p>}{phase==="unavailable"&&<p role="status">Chat is temporarily unavailable. Please try again later.</p>}{phase==="exhausted"&&<p role="status">Today's free practice is used up.</p>}{error&&<p role="alert">{error}</p>}
    {challenge.requested&&phase==="ready"&&<div ref={challenge.host} aria-label="Human verification"/>}
   </div>
   <form onSubmit={event=>void send(event)} style={{display:"flex",flex:"none",gap:"8px",paddingTop:"10px",borderTop:"1px solid var(--line,#e5e2ed)"}}><input value={draft} onChange={event=>setDraft(event.target.value)} disabled={busy||["checking","starting","unavailable","exhausted"].includes(phase)} placeholder="Say something in English" style={{boxSizing:"border-box",flex:1,minWidth:0,minHeight:"46px",padding:"0 12px"}}/><button type="submit" disabled={busy||!draft.trim()} style={{minWidth:"64px",minHeight:"46px"}}>Send</button></form>
  </div>
 </div>,document.body)}
 </>;
}
