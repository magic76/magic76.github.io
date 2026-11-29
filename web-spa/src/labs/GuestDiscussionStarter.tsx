import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {fetchGuestTrialConfig,invalidateGuestTrialConfig,GUEST_DISCUSSION_ENDPOINT,type GuestDiscussionGrant} from "../lib/guestTrial";
import {useGuestTextChallenge} from "../live/guestTextChallenge";
import {guestStartDeadline} from "../live/guestMicRetry";

type Phase="checking"|"ready"|"login"|"exhausted"|"full"|"unavailable";
export function GuestDiscussionStarter({disabled,onBusy,onGrant}:{disabled:boolean;onBusy:(value:boolean)=>void;onGrant:(grant:GuestDiscussionGrant,ctx:AudioContext)=>Promise<void>}){
 const [phase,setPhase]=useState<Phase>("checking");
 const [siteKey,setSiteKey]=useState("");
 const [member,setMember]=useState(false);
 const [remaining,setRemaining]=useState<number|null>(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [refresh,setRefresh]=useState(0);
 const alive=useRef(false);
 const pending=useRef<AbortController|null>(null);
 const {host,requested,waitForChallenge}=useGuestTextChallenge(true,phase,siteKey);
 useEffect(()=>{
  alive.current=true;
  const controller=new AbortController();
  void (async()=>{
   const config=await fetchGuestTrialConfig();
   if(controller.signal.aborted)return;
   if(!config.enabled||config.discussionSeconds!==180||!config.siteKey){setPhase("unavailable");return}
   // Do not downgrade a member to anonymous after an auth transport error.
   const response=await fetch("/api/auth/session",{credentials:"same-origin",cache:"no-store",signal:controller.signal});
   if(!response.ok)throw Error("Session unavailable");
   const account=await response.json();
   if(controller.signal.aborted)return;
   const signedIn=typeof account?.user?.id==="string"&&Boolean(account.user.id);
   setMember(signedIn);
   if(config.signinRequired&&!signedIn){setPhase("login");return}
   const quota=signedIn?account.trial:config.trial;
   const left=quota&&Number.isInteger(quota.limit)&&quota.limit>0&&Number.isInteger(quota.used)&&quota.used>=0&&quota.used<=quota.limit?quota.limit-quota.used:null;
   setRemaining(left);setSiteKey(config.siteKey);setPhase(left===0?"exhausted":"ready");
  })().catch(()=>{if(!controller.signal.aborted)setPhase("unavailable")});
  const visibility=()=>{if(document.hidden)pending.current?.abort()};
  const hide=()=>pending.current?.abort();
  document.addEventListener("visibilitychange",visibility);
  window.addEventListener("pagehide",hide);
  return()=>{alive.current=false;controller.abort();pending.current?.abort();document.removeEventListener("visibilitychange",visibility);window.removeEventListener("pagehide",hide)};
 },[refresh]);
 async function begin(){
  if(disabled||phase!=="ready"||pending.current)return;
  const controller=new AbortController();pending.current=controller;
  setBusy(true);onBusy(true);setNotice("");
  let ctx:AudioContext|undefined,handedOff=false;
  try{
   // Unlock output on the actual Start click; listening doesn't require a mic.
   ctx=new AudioContext();
   await guestStartDeadline(ctx.resume(),10000,"audio");
   if(ctx.state!=="running"||controller.signal.aborted||document.hidden)throw Error("Audio unavailable");
   const challengeToken=await waitForChallenge();
   if(controller.signal.aborted||document.hidden)return;
   let authTicket="";
   if(member){
    const response=await guestStartDeadline(fetch("/api/auth/guest-ticket",{method:"POST",credentials:"same-origin",cache:"no-store",signal:controller.signal,headers:{"content-type":"application/json"},body:"{}"}),20000,"ticket",undefined,()=>controller.abort());
    if(response.status===401){setPhase("login");return}
    if(!response.ok)throw Error("Ticket unavailable");
    const proof=await response.json();
    if(typeof proof.ticket!=="string"||!proof.ticket)throw Error("Ticket unavailable");
    authTicket=proof.ticket;
   }
   if(controller.signal.aborted||document.hidden)return;
   const result=await guestStartDeadline((async()=>{
    const response=await fetch(GUEST_DISCUSSION_ENDPOINT,{method:"POST",cache:"no-store",signal:controller.signal,headers:{"content-type":"application/json"},body:JSON.stringify({challengeToken,...(authTicket?{authTicket}:{})})});
    const data=await response.json();return {response,data};
   })(),20000,"discussion",undefined,()=>controller.abort());
   if(controller.signal.aborted||!alive.current||document.hidden)return;
   const {response,data}=result;
   if(!response.ok){
    if(data.code==="ALREADY_USED"){setPhase("exhausted");setRemaining(0)}
    else if(data.code==="DAILY_LIMIT")setPhase("full");
    else if(data.code==="SIGNIN_REQUIRED")setPhase("login");
    else setNotice("免費試用暫時無法開始，請重新驗證後再試。");
    return;
   }
   if(data.seconds!==180||typeof data.model!=="string"||typeof data.token!=="string"||typeof data.partnerToken!=="string"||!data.token||!data.partnerToken||data.token===data.partnerToken||!Number.isFinite(Date.parse(data.expiresAt))||!Number.isFinite(Date.parse(data.issuedAt))||Date.parse(data.expiresAt)-Date.parse(data.issuedAt)!==190000||Boolean(data.member)!==member)throw Error("Invalid paired grant");
   invalidateGuestTrialConfig();
   window.dispatchEvent(new Event("crew:guest-trial-used"));
   handedOff=true;await onGrant(data as GuestDiscussionGrant,ctx);
  }catch{if(alive.current)setNotice("無法開始免費試用，請確認網路或稍後再試。")}
  finally{
   if(!handedOff&&ctx&&ctx.state!=="closed")void ctx.close().catch(()=>{});
   pending.current=null;
   if(alive.current){setBusy(false);onBusy(false)}
  }
 }
 return <section className="ai-talk-guest-start" aria-label="免費試用">
  <strong>免費試用 · 最多 3 分鐘</strong>
  <p>與 AI 老師和朋友共用每日語音額度，每場扣 1 次。字幕翻譯使用每日文字額度。</p>
  {remaining!==null&&<p>今日剩餘語音額度：{remaining} 次</p>}
  {phase==="checking"&&<p role="status">確認免費額度…</p>}
  {phase==="ready"&&<><button className="btn ai-talk-start" type="button" disabled={disabled||busy} onClick={()=>void begin()}>{busy?"準備免費試用…":"免費加入討論"}</button>{requested&&<div ref={host} aria-label="Turnstile verification"/>}</>}
  {phase==="login"&&<p role="status">請先<Link to="/account">登入會員</Link>後試用。</p>}
  {phase==="exhausted"&&<p role="status">今日免費語音額度已用完。{!member&&<Link to="/account">登入會員取得會員額度</Link>}</p>}
  {phase==="full"&&<p role="status">今天全站免費語音名額已不足。</p>}
  {phase==="unavailable"&&<p role="status">免費試用目前無法使用。</p>}
  {(phase==="unavailable"||phase==="full"||phase==="exhausted")&&<button className="btn secondary" type="button" disabled={busy} onClick={()=>{invalidateGuestTrialConfig();setPhase("checking");setRefresh(n=>n+1)}}>重新檢查額度</button>}
  {notice&&<p role="status">{notice}</p>}
  <Link to="/account?returnTo=%2Flab%2Fai-talk#settings-gemini">使用自己的 Gemini API Key</Link>
 </section>;
}
