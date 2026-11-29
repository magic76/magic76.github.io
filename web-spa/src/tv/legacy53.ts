// Narrow no-module fallback for the LG companion only. Reuse CrewLive and
// the existing parent/nonce/MessagePort checks, not a new relay.
import "./legacy53-polyfills.mjs";
import {getLgRemoteMic} from "./remoteMic";
import "../../../crew-live.js";
import type {LiveSession,LiveSessionOptions} from "../lib/runtime";

function readExistingKey(){
 try{return(localStorage.getItem("crew_gemini_api_key")||sessionStorage.getItem("crew_gemini_api_key_session")||"").trim()}catch{return""}
}
function mountLegacyTeacher(){
 const root=document.getElementById("root");
 if(!root||"noModule" in document.createElement("script")||window.parent===window||!/^\/?tv\/app\/?$/.test(window.location.pathname)||
  !/^[a-f0-9]{32}$/.test(new URLSearchParams(window.location.search).get("lgMic")||""))return;
 root.innerHTML=`<style>
  #tv53-teacher{font:20px/1.5 Arial,sans-serif;background:#111827;color:#f8fafc;min-height:90vh;padding:28px;box-sizing:border-box}
  #tv53-teacher h1{font-size:32px;margin:0 0 8px}
  #tv53-teacher img{width:112px;height:112px;border-radius:56px;object-fit:cover;float:left;margin:0 24px 16px 0}
  #tv53-teacher .tv53-controls{clear:both;margin:20px 0}
  #tv53-teacher input,#tv53-teacher button{font:inherit;padding:12px;border:1px solid #8a9cb7;border-radius:8px;margin:6px;color:#fff;background:#27354d}
  #tv53-teacher input{width:52%;max-width:460px}
  #tv53-teacher button:focus,#tv53-teacher input:focus{outline:4px solid #facc15}
  #tv53-teacher button:disabled{opacity:.45}
  #tv53-history{max-height:32vh;overflow:auto;background:#1f2937;padding:16px;border-radius:12px}
  #tv53-history p{margin:8px 0;white-space:pre-wrap;word-wrap:break-word}
  #tv53-status{color:#93c5fd}
 </style><section id="tv53-teacher">
 <img src="/assets/teacher/teacher-emma.webp" alt="Emma">
 <h1>Emma 老師</h1><p>英文 · 雙語模式 · LG 舊版相容通話</p>
 <p id="tv53-status" role="status">請先確認手機已與電視配對，再開始通話。</p>
 <div class="tv53-controls"><label for="tv53-key">Gemini API key（自備）</label><input id="tv53-key" type="password" autocomplete="off" placeholder="未設定時輸入">
 <button id="tv53-start">開始通話</button><button id="tv53-stop" disabled>掛斷</button></div>
 <p>等老師說完，再用手機原有的語音功能開始／結束收音。此實驗版不提供免費額度、帳號功能或教學白板。</p>
 <div id="tv53-history" aria-label="對話字幕"></div>
 <p id="tv53-input"></p><p id="tv53-output"></p></section>`;
 const keyInput=document.getElementById("tv53-key") as HTMLInputElement;
 const start=document.getElementById("tv53-start") as HTMLButtonElement;
 const stop=document.getElementById("tv53-stop") as HTMLButtonElement;
 const status=document.getElementById("tv53-status")!;
 const history=document.getElementById("tv53-history")!;
 const input=document.getElementById("tv53-input")!;
 const output=document.getElementById("tv53-output")!;
 if(readExistingKey())keyInput.placeholder="已偵測到此網頁保存的 key";
 let session:LiveSession|null=null;
 let busy=false;
 function setStatus(value:string){status.textContent=value}
 function controls(active:boolean){start.disabled=active;stop.disabled=!active;keyInput.disabled=active}
 function append(label:string,value:string|undefined){
  if(!value)return;
  const line=document.createElement("p");line.textContent=label+value;history.appendChild(line);
  while(history.childNodes.length>40)history.removeChild(history.firstChild!);
  history.scrollTop=history.scrollHeight;
 }
 function finish(current:LiveSession){
  if(session!==current)return;
  session=null;busy=false;controls(false);
 }
 start.addEventListener("click",()=>{
  if(busy||session)return;
  const key=keyInput.value.trim()||readExistingKey();
  if(!key){setStatus("請輸入自己的 Gemini API key；此版本不使用免費額度。");keyInput.focus();return}
  try{
   const remoteMic=getLgRemoteMic();
   if(!remoteMic||!window.CrewLive)throw Error("手機麥克風橋接尚未連線");
   const options:LiveSessionOptions&{deps:{getKey:()=>string;isAndroid:boolean}}={
    remoteMic,voice:"Sulafat",volume:100,protectOpening:true,requireOpeningAudio:true,manualInterruptOnly:true,
    system:"You are Emma, a patient English tutor for a Taiwanese learner. Speak mainly in clear, short English sentences, with brief Traditional Chinese explanations when needed. Correct one useful mistake gently and invite a retry. Avoid repetitive praise. Ask one question at a time and allow the learner to respond.",
    openingPrompt:"Greet the learner in simple English and ask one easy question to start a short speaking practice.",
    deps:{getKey:()=>key,isAndroid:false},
    onStatus:setStatus,
    onInputTranscript:value=>{input.textContent=value?"你："+value:""},
    onOutputTranscript:value=>{output.textContent=value?"Emma："+value:""},
    onTranscriptTurn:turn=>{append("你：",turn.input);append("Emma：",turn.output);input.textContent="";output.textContent=""},
    onSpeaking:speaking=>{if(speaking)setStatus("Emma 說話中，請先不要收音。")},
    onError:()=>{setStatus("Gemini Live 連線失敗，請檢查 key、網路與電視相容性。")},
    onTerminal:()=>{finish(current)}
   };
   const current=new window.CrewLive.Session(options);
   session=current;busy=true;controls(true);keyInput.value="";
   void current.start().then(()=>{if(session===current&&current.ready)setStatus("已連線，等老師說完後使用手機語音。")}).catch(()=>{
    if(session===current){setStatus("無法開始語音通話，請檢查 key、手機配對或網路。");finish(current)}
   });
  }catch{setStatus("手機麥克風橋接尚未連線，請返回 LG App 重新進入。")}
 });
 stop.addEventListener("click",()=>{
  const current=session;if(!current)return;
  stop.disabled=true;
  void current.stop().then(()=>{finish(current);setStatus("已掛斷。")}).catch(()=>{finish(current);setStatus("通話已結束，請重新開啟頁面。")});
 });
 window.addEventListener("pagehide",()=>{if(session)void session.stop({reason:"page-leave",emitTerminal:false}).catch(()=>{})});
}
mountLegacyTeacher();
