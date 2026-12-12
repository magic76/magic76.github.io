import {useEffect,useRef,useState} from "react";
import {geminiKey} from "../lib/runtime";
import {LIVE_VOICES} from "../live/voiceIdentity";
import {fetchLiveVoiceCatalog} from "../live/voiceLibrary";
import type {CatalogVoice} from "../live/characterVoicePolicy.mjs";
import {previewTeacherVoice,type PreviewStatus} from "../teacher/teacherVoicePreview";
import {TEACHER_PROFILES} from "../teacher/teacherProfiles";

export function CustomFriendVoicePicker({value,en,onChange}:{value:string;en:boolean;onChange:(voice:string)=>void}){
 const t=(zh:string,english:string)=>en?english:zh;
 const [catalog,setCatalog]=useState<CatalogVoice[]>([]),[loading,setLoading]=useState(false),[failed,setFailed]=useState(false);
 const [search,setSearch]=useState(""),[limit,setLimit]=useState(100),[preview,setPreview]=useState<PreviewStatus|null>(null);
 const request=useRef<AbortController|null>(null),stopPreview=useRef<(()=>void)|null>(null);
 const hasKey=Boolean(geminiKey());
 useEffect(()=>()=>{request.current?.abort();stopPreview.current?.()},[]);
 useEffect(()=>()=>{stopPreview.current?.();stopPreview.current=null},[value]);
 async function load(){
  if(!hasKey||loading)return;
  request.current?.abort();
  const controller=new AbortController();request.current=controller;
  setLoading(true);setFailed(false);
  const deadline=window.setTimeout(()=>controller.abort(),20000);
  try{const voices=await fetchLiveVoiceCatalog(geminiKey(),controller.signal);if(!controller.signal.aborted&&request.current===controller)setCatalog(voices)}
  catch{if(request.current===controller)setFailed(true)}
  finally{window.clearTimeout(deadline);if(request.current===controller)setLoading(false)}
 }
 function choose(voice:string){stopPreview.current?.();stopPreview.current=null;setPreview(null);onChange(voice)}
 function audition(){
  stopPreview.current?.();setPreview(null);
  stopPreview.current=previewTeacherVoice(TEACHER_PROFILES[0],en?"en-US":"zh-TW",setPreview,{customCharacterVoiceId:value,regionalSample:true});
 }
 const term=search.trim().toLowerCase();
 const matches=catalog.filter(v=>!(LIVE_VOICES as readonly string[]).includes(v.id)&&(!term||[v.id,v.name,v.language,v.accent,v.gender,v.persona,v.description].join(" ").toLowerCase().includes(term)));
 const visible=matches.slice(0,limit);
 const selected=catalog.find(v=>v.id===value);
 const extra=!(LIVE_VOICES as readonly string[]).includes(value)&&!visible.some(v=>v.id===value);
 const label=(v:CatalogVoice)=>[v.name,v.language,v.gender,v.persona].filter(Boolean).join(" · ");
 return <fieldset className="custom-friend-voice-picker">
  <legend>{t("聲音","Voice")} · Gemini 4 Live</legend>
  <label>{t("選擇音色","Select voice")}<select value={value} onChange={e=>choose(e.target.value)}>
   {extra&&<option value={value}>{selected?label(selected):value}</option>}
   <optgroup label={t("基本音色","Standard voices")}>{LIVE_VOICES.map(v=><option key={v} value={v}>{v}</option>)}</optgroup>
   {!!visible.length&&<optgroup label={t("Gemini 4 擴充音色","Gemini 4 expanded voices")}>{visible.map(v=><option key={v.id} value={v.id}>{label(v)}</option>)}</optgroup>}
  </select></label>
  {!!catalog.length&&<><label>{t("搜尋擴充音色","Search expanded voices")}<input type="search" value={search} onChange={e=>{setSearch(e.target.value);setLimit(100)}} placeholder={t("名稱、語言、口音、風格","Name, language, accent, style")}/></label>
   <p className="souls-muted" role="status">{t("符合的擴充音色","Matching expanded voices")}: {matches.length}</p>
   {visible.length<matches.length&&<button type="button" onClick={()=>setLimit(n=>n+100)}>{t("顯示更多","Show more")}</button>}</>}
  <div className="souls-actions">
   <button type="button" disabled={!hasKey||loading} onClick={()=>void load()}>{loading?t("載入中…","Loading…"):catalog.length?t("重新載入目錄","Reload catalog"):t("載入 Gemini 4 完整音色","Load full Gemini 4 catalog")}</button>
   <button type="button" disabled={!hasKey} onClick={audition}>{t("試聽","Preview")}</button>
   {(preview?.state==="connecting"||preview?.state==="playing")&&<button type="button" onClick={()=>{stopPreview.current?.();stopPreview.current=null;setPreview(null)}}>{t("停止","Stop")}</button>}
  </div>
  {!hasKey&&<p className="souls-muted">{t("基本音色可直接使用；完整目錄與試聽需要自己的 Gemini Key，試聽使用自備 Key。","Standard voices are available now. The full catalog and previews require your own Gemini Key; previews use that key.")}</p>}
  {failed&&<p role="alert">{t("音色目錄載入失敗，仍可使用基本音色。","Could not load voice catalog. Standard voices remain available.")}</p>}
  {preview&&<p role="status">{({connecting:t("連線中…","Connecting…"),playing:t("播放中…","Playing…"),finished:t("試聽完成","Preview finished"),error:t("試聽失敗，請確認音色與 Gemini Key 後重試。","Preview failed. Check the voice and Gemini Key and try again.")})[preview.state]}</p>}
 </fieldset>;
}
