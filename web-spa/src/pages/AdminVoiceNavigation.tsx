import {useEffect,useRef,useState} from "react";
import {useNavigate} from "react-router-dom";

type Recognition = {
 lang:string; interimResults:boolean; continuous:boolean;
 onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;
 onerror:(()=>void)|null; onend:(()=>void)|null;
 start:()=>void; abort:()=>void;
};
const routes = [
 [/五十音|平假名|日文|japanese|hiragana/i,"/teacher/japanese"],
 [/程度|評估|assessment|level test/i,"/teacher/level-check"],
 [/朗讀|發音|糾音|pronunciation/i,"/teacher/pronunciation"],
 [/情境|面試|點餐|roleplay|scenario/i,"/teacher/course"],
 [/教材|textbook/i,"/teacher/textbook"],
 [/進度|學習計畫|繼續學|progress|resume/i,"/learn/plan"],
 [/新聞|news/i,"/news"],
 [/朋友|聊天|friend/i,"/chat"],
 [/英文|學習|english|learn/i,"/learn"]
] as const;

export function AdminVoiceNavigation(){
 const navigate=useNavigate();
 const [allowed,setAllowed]=useState(false);
 const [open,setOpen]=useState(false);
 const [value,setValue]=useState("");
 const [status,setStatus]=useState("");
 const [listening,setListening]=useState(false);
 const recognition=useRef<Recognition|null>(null);
 const timeout=useRef<number|undefined>(undefined);
 const stop=()=>{
  window.clearTimeout(timeout.current);
  const current=recognition.current;
  recognition.current=null;
  if(current){current.onresult=null;current.onerror=null;current.onend=null;current.abort()}
 };
 useEffect(()=>{
  const controller=new AbortController();
  void fetch("/api/usage/admin",{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(async response=>response.ok&&(await response.json()).admin===true)
   .then(result=>{if(!controller.signal.aborted)setAllowed(result)})
   .catch(()=>{if(!controller.signal.aborted)setAllowed(false)});
  return()=>controller.abort();
 },[]);
 useEffect(()=>{
  const cancel=()=>{stop();setListening(false)};
  const hidden=()=>{if(document.hidden)cancel()};
  document.addEventListener("visibilitychange",hidden);
  return()=>{document.removeEventListener("visibilitychange",hidden);stop()};
 },[]);
 const execute=(command:string)=>{
  if(!allowed)return;
  stop();setListening(false);
  const match=routes.find(([pattern])=>pattern.test(command.trim()));
  if(!match){setStatus("找不到對應功能，請試試英文教材、日文五十音或朗讀糾音。");return}
  navigate(match[1]);
 };
 const listen=()=>{
  if(!allowed||listening)return;
  const browser=window as unknown as {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
  const Constructor=browser.SpeechRecognition||browser.webkitSpeechRecognition;
  if(!Constructor){setStatus("此裝置不支援語音辨識，請使用文字指令。");return}
  try{
   const current=new Constructor();
   recognition.current=current;
   current.lang="zh-TW";current.continuous=false;current.interimResults=false;
   current.onresult=event=>{if(recognition.current!==current)return;const command=event.results[0]?.[0]?.transcript||"";setValue(command);execute(command)};
   current.onerror=()=>{stop();setListening(false);setStatus("語音辨識失敗，請重試或輸入文字。")};
   current.onend=()=>{stop();setListening(false)};
   setStatus("");setListening(true);current.start();
   timeout.current=window.setTimeout(()=>{stop();setListening(false);setStatus("收音已逾時，請重試。")},10000);
  }catch{stop();setListening(false);setStatus("無法啟動語音辨識，請使用文字。")}
 };
 if(!allowed)return null;
 return <section aria-label="管理員語音導航" style={{maxWidth:420,margin:"12px auto",padding:12,color:"inherit"}}>
  <button type="button" aria-expanded={open} onClick={()=>{stop();setListening(false);setOpen(!open)}}>語音小助手 · Admin MVP</button>
  {open&&<form onSubmit={event=>{event.preventDefault();execute(value)}}>
   <p>單次語音指令，不使用 Gemini。瀏覽器語音辨識可能使用裝置供應商的服務。</p>
   <button type="button" onClick={listening?()=>{stop();setListening(false)}:listen}>{listening?"停止收音":"開始說話"}</button>
   <input aria-label="導航指令" value={value} onChange={event=>setValue(event.target.value)} placeholder="例如：我要學日文五十音"/>
   <button type="submit">前往</button><p role="status">{status}</p>
  </form>}
 </section>;
}
