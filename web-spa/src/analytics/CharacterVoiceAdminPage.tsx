import {useEffect,useMemo,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {checkAdminLiveAccess} from "../live/adminLiveModel";
import {geminiKey} from "../lib/runtime";
import {fetchLiveVoiceCatalog} from "../live/voiceLibrary";
import {ROLE_VOICE_PROFILES,recommendRoleVoices,validateRoleVoiceMap,type CatalogVoice,type RoleVoiceMap} from "../live/characterVoicePolicy.mjs";
import {invalidateCharacterVoices} from "../live/characterVoices";
import {TEACHER_PROFILES} from "../teacher/teacherProfiles";
import {previewTeacherVoice,type PreviewStatus} from "../teacher/teacherVoicePreview";

const ENDPOINT="/api/voice/character-voices";
const FILTERS=[["language","語言"],["accent","口音"],["gender","性別"],["pitch","音高"],["context","使用情境"],["persona","人物風格"]] as const;
type FilterKey=typeof FILTERS[number][0];
const PAGE_SIZE=40;
export default function CharacterVoiceAdminPage(){
 const [access,setAccess]=useState<"checking"|"allowed"|"denied">("checking");
 const [revision,setRevision]=useState(0);
 const [catalog,setCatalog]=useState<CatalogVoice[]>([]);
 const [saved,setSaved]=useState<RoleVoiceMap>({});
 const [draft,setDraft]=useState<RoleVoiceMap>({});
 const [roleKey,setRoleKey]=useState(ROLE_VOICE_PROFILES[0].key);
 const [filters,setFilters]=useState<Partial<Record<FilterKey,string>>>({});
 const [search,setSearch]=useState("");
 const [page,setPage]=useState(0);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false);
 const [message,setMessage]=useState("");
 const [preview,setPreview]=useState<PreviewStatus|null>(null);
 const stopPreview=useRef<null|(()=>void)>(null);
 useEffect(()=>{
  const controller=new AbortController();
  const run=async()=>{
   setLoading(true);setMessage("");setAccess("checking");setCatalog([]);
   const allowed=await checkAdminLiveAccess(controller.signal);
   if(controller.signal.aborted)return;
   if(!allowed){setAccess("denied");setLoading(false);return}
   setAccess("allowed");
   try{
    const response=await fetch(ENDPOINT+"?admin=1",{credentials:"same-origin",cache:"no-store",signal:controller.signal});
    if(!response.ok)throw Error("無法讀取已發布配置");
    const current=validateRoleVoiceMap((await response.json()).voices);
    if(!current)throw Error("配置格式無效");
    if(controller.signal.aborted)return;
    setSaved(current);setDraft(current);
    const key=geminiKey();
    if(!key){setMessage("請先在設定中加入自備 Gemini API Key，才能載入 Google 聲線目錄及試聽。");return}
    const voices=await fetchLiveVoiceCatalog(key,controller.signal);
    if(controller.signal.aborted)return;
    setCatalog(voices);
    if(!Object.keys(current).length){
     setDraft(recommendRoleVoices(voices,"en-US"));
     setMessage("已依全部角色特質產生推薦草稿；請確認試聽後發布。");
    }
   }catch(err){if(!controller.signal.aborted)setMessage(err instanceof Error?err.message:"無法載入聲線目錄")}
   finally{if(!controller.signal.aborted)setLoading(false)}
  };
  void run();
  return()=>{controller.abort();stopPreview.current?.();stopPreview.current=null};
 },[revision]);
 const selectedRole=ROLE_VOICE_PROFILES.find(role=>role.key===roleKey)||ROLE_VOICE_PROFILES[0];
 const filtered=useMemo(()=>catalog.filter(voice=>{
  const term=search.trim().toLowerCase();
  return FILTERS.every(([key])=>!filters[key]||voice[key]===filters[key])&&
   (!term||[voice.id,voice.name,voice.language,voice.accent,voice.persona,voice.context,voice.description].join(" ").toLowerCase().includes(term));
 }),[catalog,filters,search]);
 const dirty=ROLE_VOICE_PROFILES.some(role=>(draft[role.key]||"")!==(saved[role.key]||""));
 const assigned=ROLE_VOICE_PROFILES.filter(role=>Boolean(draft[role.key])).length;
 const changed=ROLE_VOICE_PROFILES.filter(role=>(draft[role.key]||"")!==(saved[role.key]||"")).length;
 function audition(id:string,language:string){
  stopPreview.current?.();setPreview(null);
  const profile=TEACHER_PROFILES.find(p=>"teacher:"+p.id===roleKey)||TEACHER_PROFILES[0];
  stopPreview.current=previewTeacherVoice(profile,language||"en-US",setPreview,{catalogVoiceId:id,regionalSample:true});
 }
 function assign(id:string){
  const duplicate=ROLE_VOICE_PROFILES.find(role=>role.key!==roleKey&&draft[role.key]===id);
  if(duplicate){setMessage("此音色已分配給 "+duplicate.name+"，請選其他聲線。");return}
  setDraft(previous=>({...previous,[roleKey]:id}));setMessage("");
 }
 async function publish(){
  if(saving||!dirty)return;
  setSaving(true);setMessage("");
  try{
   const ids=new Set(catalog.map(v=>v.id));
   if(Object.entries(draft).some(([key,id])=>saved[key]!==id&&!ids.has(id)))throw Error("新增音色必須來自本次 Google 聲線目錄");
   const response=await fetch(ENDPOINT,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({voices:draft})});
   if(!response.ok)throw Error("發布失敗（HTTP "+response.status+"）");
   const next=validateRoleVoiceMap((await response.json()).voices);
   if(!next)throw Error("無法確認發布結果");
   setSaved(next);setDraft(next);invalidateCharacterVoices();
   setMessage("已發布。Live 4 新通話將在快取更新後使用新聲線。");
  }catch(err){setMessage(err instanceof Error?err.message:"發布失敗")}
  finally{setSaving(false)}
 }
 if(access==="checking")return <main className="shell"><p role="status">確認管理員權限中…</p></main>;
 if(access==="denied")return <main className="shell"><p role="alert">僅限管理員使用。</p><Link to="/me">返回我的頁面</Link></main>;
 return <main className="shell" style={{display:"grid",gap:16,paddingBottom:32}}>
  <header className="section panel">
   <Link to="/usage">← 管理後台</Link><h1>角色音色管理</h1>
   <p>Gemini 4 Live · Google 預設聲線目錄 · 32 位老師與朋友及 5 個遊戲角色</p>
   <p className="meta">按角色特質推薦獨立音色，預設優先英語聲線；其他語言及口音可依目錄篩選。僅 Live 4 使用發布配置；舊模型及個人指定聲線保持原設定。試聽使用你的 Gemini API Key。</p>
   <div className="actions">
    <button className="btn secondary" disabled={loading||saving} onClick={()=>setRevision(v=>v+1)}>重新載入目錄</button>
    <button className="btn secondary" disabled={!catalog.length||saving} onClick={()=>{setDraft(recommendRoleVoices(catalog,filters.language||"en-US"));setMessage("已重新產生推薦草稿，尚未發布。")}}>依角色自動分配全部</button>
    <button className="btn secondary" disabled={saving} onClick={()=>{setDraft({});setMessage("已準備還原原始聲線，發布後生效。")}}>全部還原原音色</button>
    <button className="btn" disabled={!dirty||saving||loading} onClick={()=>void publish()}>{saving?"發布中…":"發布全站配置"}</button>
   </div>
   <p role="status">{loading?"載入 Google 聲線目錄中…":catalog.length+" 種目錄聲線"} · {assigned}/{ROLE_VOICE_PROFILES.length} 位已分配新聲線 · {changed} 項未發布</p>
   {message&&<p role="status">{message}</p>}
  </header>
  <section className="section panel">
   <h2>選擇角色</h2>
   <label>角色<select value={roleKey} onChange={e=>{setRoleKey(e.target.value);setPage(0);stopPreview.current?.();setPreview(null)}}>
    {ROLE_VOICE_PROFILES.map(role=><option key={role.key} value={role.key}>{role.key.startsWith("friend:")?"朋友":role.key.startsWith("teacher:")?"老師":"遊戲"} · {role.name}</option>)}
   </select></label>
   <p><strong>{selectedRole.name}</strong> · {selectedRole.gender} / {selectedRole.pitch} / {selectedRole.context}</p>
   <p>理想風格：{selectedRole.keywords}</p>
   <p>原聲線：{selectedRole.legacy} · 目前草稿：{draft[roleKey]||"原聲線"}</p>
   <div className="actions">
    <button className="btn secondary" onClick={()=>audition(draft[roleKey]||selectedRole.legacy,filters.language||"en-US")}>試聽目前草稿</button>
    <button className="btn secondary" onClick={()=>{stopPreview.current?.();setPreview(null)}}>停止播放</button>
    <button className="btn secondary" onClick={()=>setDraft(previous=>{const next={...previous};delete next[roleKey];return next})}>還原此角色</button>
   </div>
   {preview&&<p role="status">{preview.message||({connecting:"連線中…",playing:"播放中…",finished:"試聽完成",error:"試聽失敗"}[preview.state])}</p>}
  </section>
  <section className="section panel">
   <h2>聲線目錄</h2>
   <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:12}}>
    {FILTERS.map(([key,label])=><label key={key}>{label}<select value={filters[key]||""} onChange={e=>{setFilters(previous=>({...previous,[key]:e.target.value}));setPage(0)}}>
     <option value="">全部</option>
     {[...new Set(catalog.map(v=>v[key]).filter(Boolean))].sort().map(value=><option key={value} value={value}>{value}</option>)}
    </select></label>)}
    <label>搜尋<input value={search} onChange={e=>{setSearch(e.target.value);setPage(0)}} placeholder="Voice ID 或聲音描述"/></label>
   </div>
   <p>{filtered.length} 個結果</p>
   <div style={{display:"grid",gap:8}}>
    {filtered.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE).map(voice=><article key={voice.id} style={{padding:12,border:"1px solid var(--line,#ccc)",borderRadius:12}}>
     <strong>{voice.name}</strong> <small>{voice.id}</small>
     <p>{[voice.language,voice.accent,voice.gender,voice.pitch,voice.persona,voice.context].filter(Boolean).join(" · ")}</p>
     {voice.description&&<p className="meta">{voice.description}</p>}
     <div className="actions">
      <button className="btn secondary" onClick={()=>audition(voice.id,voice.language)}>試聽</button>
      <button className="btn secondary" disabled={draft[roleKey]===voice.id||saving} onClick={()=>assign(voice.id)}>套用給 {selectedRole.name}</button>
     </div>
    </article>)}
   </div>
   <div className="actions">
    <button className="btn secondary" disabled={page===0} onClick={()=>setPage(v=>v-1)}>上一頁</button>
    <button className="btn secondary" disabled={(page+1)*PAGE_SIZE>=filtered.length} onClick={()=>setPage(v=>v+1)}>下一頁</button>
   </div>
  </section>
  <section className="section panel">
   <h2>全角色配置</h2>
   <div style={{display:"grid",gap:6}}>
    {ROLE_VOICE_PROFILES.map(role=><button type="button" className="btn secondary" key={role.key} onClick={()=>{setRoleKey(role.key);setPage(0);window.scrollTo({top:0,behavior:"smooth"})}} style={{textAlign:"left",overflowWrap:"anywhere",whiteSpace:"normal"}}>
     {role.key.startsWith("friend:")?"朋友":role.key.startsWith("teacher:")?"老師":"遊戲"} · {role.name}：{role.legacy} → {draft[role.key]||"原聲線"}{(draft[role.key]||"")!==(saved[role.key]||"")?"（未發布）":""}
    </button>)}
   </div>
  </section>
 </main>;
}
