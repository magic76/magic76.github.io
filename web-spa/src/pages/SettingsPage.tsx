import {CopyVoiceLog} from "../live/CopyVoiceLog";
import {useAssessmentAccount} from "../teacher/useAssessmentAccount";
import {Arrow} from "../components/Arrow";
import {useTeacherStore} from "../store/teacherStore";
import {readAdminLiveModel,writeAdminLiveModel,EXPERIMENTAL_LIVE_MODEL} from "../live/adminLiveModel";
import{useEffect,useState}from"react";
import{useTranslation}from"react-i18next";
import{LanguageSwitcher}from"../i18n/LanguageSwitcher";
import{personalMemoryEnabled,setPersonalMemoryEnabled}from"../teacher/studentMemory";
import{friendMemoryEnabled,setFriendMemoryEnabled}from"../friends/friendMemory";
import{downloadBackup,importBackup}from"../lib/backup";
import{GeminiConnectionPanel}from"./GeminiConnectionPanel";
import {BuildVersion} from "../components/BuildVersion";
import {Link,useLocation,useNavigate} from "react-router-dom";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import {NATIVE_LANGUAGES} from "../teacher/teacherLocale";
import {useClientReady} from "../lib/useClientReady";
import {isCrewAndroidShell} from "../lib/platform";
import {probeNativeDeviceCapabilities} from "../lib/deviceCapabilities";
import {getOnboardingCopy} from "../onboarding/copy";
import {REOPEN_ONBOARDING_EVENT} from "../onboarding/OnboardingGate";
import {DeviceAndAppPanel} from "./DeviceAndAppPanel";
import {Icon} from "../components/Icon";
import {PlayStoreLink} from "../components/PlayStoreLink";
import {fetchAdminDisplayAccess} from "../lib/adminDisplayAccess";
import {geminiKey} from "../lib/runtime";
import "./settingsGroups.css";

export function SettingsPage(){
 const {t,i18n}=useTranslation("settings");
 // For unlocalized legacy text, use the explicit English fallback for non-Chinese UI locales.
 const english=!i18n.language.startsWith("zh");
 const ready=useClientReady(),location=useLocation(),{hash}=location,navigate=useNavigate();
 const activeCategory=hash==="#settings-interface"?"settings-learning":hash==="#memory-settings"?"settings-data":hash==="#live-model-settings"?"settings-advanced":hash.startsWith("#settings-")?hash.slice(1):"";
 const showOverview=!activeCategory;
 const backToOverview=()=>navigate("/settings");
 const target=useTeacherStore(s=>s.targetLanguage),setTarget=useTeacherStore(s=>s.setTargetLanguage);
 const native=useTeacherStore(s=>s.nativeLanguage),setNative=useTeacherStore(s=>s.setNativeLanguage);
 const liveModel=useTeacherStore(s=>s.liveModel),setLiveModel=useTeacherStore(s=>s.setLiveModel);
 const [admin,setAdmin]=useState(false),[experimental,setExperimental]=useState(false);
 useEffect(()=>{
  if(!ready||activeCategory!=="settings-advanced")return;
  let active=true;
  void fetchAdminDisplayAccess().then(allowed=>{if(active){setAdmin(allowed);setExperimental(allowed&&readAdminLiveModel())}});
  return()=>{active=false};
 },[ready,activeCategory]);
 const canChooseModel=ready&&(admin||Boolean(geminiKey()));
 const[backupBusy,setBackupBusy]=useState(false),[backupStatus,setBackupStatus]=useState("");
 const[recordCleared,setRecordCleared]=useState(false);
 const[memoryDialogOpen,setMemoryDialogOpen]=useState(false);
 useEffect(()=>{if(!memoryDialogOpen)return;const close=(event:KeyboardEvent)=>{if(event.key==="Escape")setMemoryDialogOpen(false)};window.addEventListener("keydown",close);return()=>window.removeEventListener("keydown",close)},[memoryDialogOpen]);
 const {loading:memoryAccountLoading}=useAssessmentAccount();
 const[personalMemory,setPersonalMemory]=useState(personalMemoryEnabled),[friendTopicsMemory,setFriendTopicsMemory]=useState(friendMemoryEnabled);
 const[orbAvailable,setOrbAvailable]=useState(false);
 useEffect(()=>{
  if(!ready||!isCrewAndroidShell())return;
  let mounted=true;
  void probeNativeDeviceCapabilities().then(c=>{
   if(mounted)setOrbAvailable(Boolean(c?.cyberOrb));
  }).catch(()=>{if(mounted)setOrbAvailable(false)});
  return()=>{mounted=false};
 },[ready]);
 useEffect(()=>{
  if(hash==="#settings-gemini"){navigate("/account"+location.search+"#settings-gemini",{replace:true});return}
  if(!["#settings-learning","#settings-interface","#settings-voice","#settings-data","#memory-settings","#settings-gemini","#settings-device","#settings-advanced","#live-model-settings"].includes(hash))return;
  // Lazy-mounted settings panels may not exist when the browser first handles the hash.
  const frame=window.requestAnimationFrame(()=>document.querySelector(".crew-settings-back")?.scrollIntoView?.({block:"start"}));
  return()=>window.cancelAnimationFrame(frame);
 },[hash,location.search,navigate]);
 return <div className={"crew-settings-page"+(showOverview?" is-overview":" is-category")}>{showOverview&&<section className="hero"><h1>{t("hero.title")}</h1><p>{t("hero.desc")}</p></section>}
 {showOverview&&<nav className="crew-settings-nav" aria-label={t("group.navAria")}>
  <Link to={{hash:"#settings-learning",search:location.search}}><span className="crew-settings-nav-icon"><Icon name="teacher"/></span><span className="crew-settings-nav-copy"><strong>{t("group.navLearning")}</strong><small>{t("group.learningIntro")}</small></span><Arrow direction="chevron-right"/></Link>
  <Link to={{hash:"#settings-data",search:location.search}}><span className="crew-settings-nav-icon"><Icon name="history"/></span><span className="crew-settings-nav-copy"><strong>{t("group.navMemory")}</strong><small>{t("group.memoryIntro")}</small></span><Arrow direction="chevron-right"/></Link>
  <Link to={{hash:"#settings-device",search:location.search}}><span className="crew-settings-nav-icon"><Icon name="settings"/></span><span className="crew-settings-nav-copy"><strong>{t("group.navDevice")}</strong><small>{t("device.heading")}</small></span><Arrow direction="chevron-right"/></Link>
 </nav>}
 {!showOverview&&<button type="button" className="crew-settings-back" onClick={backToOverview}><Arrow direction="left" className="crew-arrow--plain"/> {english?"All settings":"所有設定"}</button>}
 <div className={"crew-settings-content"+(activeCategory?" active-"+activeCategory:"")}>
 {activeCategory==="settings-learning"&&<section id="settings-learning" className="section panel crew-settings-category">
  <div className="section-head"><h2>{t("group.navLearning")}</h2></div>
  <p className="meta">{t("group.learningIntro")}</p>
  <div className="crew-settings-fields">
   <label>{t("group.targetLanguage")}
    <select value={target} onChange={e=>setTarget(e.target.value)}>
     {TARGET_LANGUAGES.map(item=><option key={item.value} value={item.value}>{english?item.spoken:item.value}</option>)}
    </select>
    <small className="crew-settings-field-hint">{t("group.sharedTargetHint",{defaultValue:"Shared by teachers, friends and learning activities; does not change the interface."})}</small>
   </label>
   <label>{t("group.nativeLanguage")}
    <select value={native} onChange={e=>setNative(e.target.value as typeof native)}>
     {NATIVE_LANGUAGES.map(([code,label])=><option key={code} value={code}>{label}</option>)}
    </select>
    <small className="crew-settings-field-hint">{t("group.sharedNativeHint",{defaultValue:"Shared support language for teachers and friends."})}</small>
   </label>
  </div>
  <div className="crew-settings-locale" id="settings-interface"><LanguageSwitcher variant="settings"/></div>
 </section>}
 {activeCategory==="settings-voice"&&<div id="settings-voice" className="crew-settings-group">
  <header className="crew-settings-group-heading"><h2>{t("gemini.diagnostics")}</h2>
  </header>
  <GeminiConnectionPanel section="voice"/>
  <CopyVoiceLog/>
  <Link to={{hash:"#settings-device",search:location.search}} className="crew-settings-quick-link">{t("group.navDevice")} <Arrow/></Link>
 </div>}
 {activeCategory==="settings-data"&&<div id="settings-data" className="crew-settings-group">
  <header className="crew-settings-group-heading"><h2>{t("group.navMemory")}</h2>
   <p>{t("group.memoryIntro")}</p>
  </header>
 <section id="memory-settings" className="section panel settings-memory-panel">
  <button type="button" className="crew-settings-memory-entry" aria-haspopup="dialog" aria-expanded={memoryDialogOpen} onClick={()=>setMemoryDialogOpen(true)}>
   <span className="crew-settings-memory-copy"><strong>{english?"What I remember about you":"我記得的你"}</strong><small>{english?"Review what Koolo remembers and choose how it is used.":"查看 Koolo 記得的內容，並調整記憶使用方式。"}</small></span><Arrow direction="chevron-right"/>
  </button>
  {memoryDialogOpen&&<div className="crew-settings-memory-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setMemoryDialogOpen(false)}}>
   <section className="crew-settings-memory-dialog" role="dialog" aria-modal="true" aria-labelledby="crew-settings-memory-title">
    <header><div><h2 id="crew-settings-memory-title">{t("memory.title")}</h2><p>{t("memory.intro")}</p></div><button type="button" className="crew-settings-memory-close" aria-label={english?"Close":"關閉"} onClick={()=>setMemoryDialogOpen(false)}>×</button></header>
    <label className="row crew-settings-memory-toggle">
     <input type="checkbox" checked={personalMemory} disabled={memoryAccountLoading} onChange={e=>{const value=e.target.checked;setPersonalMemoryEnabled(value);setPersonalMemory(value)}}/>
     <span><strong>{t("memory.personal")}</strong><small>{t("memory.personalDesc")}</small></span>
    </label>
    <label className="row crew-settings-memory-toggle">
     <input type="checkbox" checked={friendTopicsMemory} onChange={e=>{const value=e.target.checked;setFriendMemoryEnabled(value);setFriendTopicsMemory(value)}}/>
     <span><strong>{t("memory.friend")}</strong><small>{t("memory.friendDesc")}</small></span>
    </label>
    <p className="meta crew-settings-memory-footnote">{t("memory.footnote")}</p>
    <div className="crew-settings-memory-actions"><Link className="crew-settings-quick-link" to="/teacher/memory" onClick={()=>setMemoryDialogOpen(false)}>{t("home:sectionHubs.me.items.memory.title")} <Arrow/></Link><button type="button" className="btn secondary small" onClick={()=>setMemoryDialogOpen(false)}>{english?"Done":"完成"}</button></div>
   </section>
  </div>}
 </section>
 <details className="section panel crew-settings-data-management">
 <summary>{t("group.dataManagement")}</summary>
 {ready&&!isCrewAndroidShell()&&<section className="section panel"><div className="section-head"><h2>{t("backup.title")}</h2><small>{t("backup.tagline")}</small></div><p className="meta">{t("backup.intro")}</p><div className="actions"><button className="btn secondary" disabled={backupBusy} onClick={async()=>{setBackupBusy(true);setBackupStatus("");try{const r=await downloadBackup();setBackupStatus(t("backup.exportSuccess",{stories:r.stories,keys:r.keys}))}catch(_){setBackupStatus(t("backup.exportError"))}finally{setBackupBusy(false)}}}>{t("backup.export")}</button><label className={"btn secondary"+(backupBusy?" disabled":"")}>{t("backup.import")}<input type="file" accept=".json,application/json" hidden disabled={backupBusy} onChange={async e=>{const file=e.target.files?.[0];e.currentTarget.value="";if(!file)return;setBackupBusy(true);setBackupStatus("");try{const r=await importBackup(file);setBackupStatus(t("backup.importSuccess",{stories:r.stories,entries:r.entries,skipped:r.skipped}))}catch(err){setBackupStatus(t("backup.importError",{reason:err instanceof Error?err.message:t("backup.importFallback")}))}finally{setBackupBusy(false)}}}/></label></div>{backupStatus&&<p className="meta" role="status">{backupStatus}</p>}<p className="meta">{t("backup.footnote")}</p></section>}
 <section className="section panel">
  <p className="meta">{t("group.clearLocalScope")}</p>
  <button className="btn secondary" type="button" onClick={()=>{
   if(!window.confirm(t("group.clearLocalScope")+"\n\n"+t("gemini.clearRecord")+"?"))return;
   ["teacher","story","fortune","teacher_pronunciation","teacher_textbook"].forEach(name=>{
    localStorage.removeItem("crew_history_"+name);localStorage.removeItem("crew_live_last_"+name);
   });
   setRecordCleared(true);
  }}>{t("gemini.clearRecord")}</button>
  {recordCleared&&<p className="meta" role="status">{t("gemini.clearedRecord")}</p>}
 </section>
 </details>
 <p className="meta" style={{marginTop:16}}><Link to="/privacy">{t("device.privacy")} <Arrow/></Link> · <Link to="/feedback?from=%2Fsettings">{t("common:contact.feedback")}</Link> · <a href="mailto:cs@koolo.app">{t("common:contact.label")} (cs@koolo.app)</a></p>
 </div>}
 {activeCategory==="settings-device"&&<section id="settings-device" className="section panel crew-settings-category">
  <div className="section-head"><h2>{t("group.navDevice")}</h2></div>
  <Link to={{hash:"#settings-voice",search:location.search}} className="crew-settings-quick-link">{t("gemini.checkMic")} <Arrow/></Link>
  <div className="crew-settings-onboarding-card"><button type="button" className="crew-settings-onboarding-replay" onClick={()=>window.dispatchEvent(new Event(REOPEN_ONBOARDING_EVENT))}>{getOnboardingCopy(i18n.resolvedLanguage||i18n.language).replay} <Arrow/></button><p className="meta">{getOnboardingCopy(i18n.resolvedLanguage||i18n.language).replayDescription}</p></div>
  <p className="meta">{ready&&isCrewAndroidShell()?t("device.android"):t("device.browser")}</p>
  <p className="meta">{t("device.storage")}</p>
  <p className="meta">{t("device.permissions")}</p>
  {ready&&isCrewAndroidShell()&&<DeviceAndAppPanel/>}
 {orbAvailable&&<Link to="/orb" className="crew-settings-orb-entry">
  <span className="crew-settings-orb-icon" aria-hidden="true">◉</span>
  <span className="crew-settings-orb-copy"><strong>{t("cyberOrb.title")}</strong><small>{t("cyberOrb.intro")}</small></span>
  <Arrow className="crew-settings-orb-arrow"/>
 </Link>}
  {ready&&!isCrewAndroidShell()&&<PlayStoreLink product="teacher" compact/>}
 </section>}

 {activeCategory==="settings-advanced"&&<details id="settings-advanced" className="crew-settings-advanced" open>
  <summary className="crew-settings-advanced-summary"><span><strong>{t("gemini.advanced")}</strong><small>{t("group.modelHeading")}</small></span><Arrow direction="down" className="crew-arrow--plain"/></summary>
  <div className="crew-settings-advanced-content">
  <p className="crew-settings-key-explainer">{t("gemini.intro")}</p>
  {!canChooseModel&&<Link className="btn secondary crew-settings-key-manage" to="/account#settings-gemini">{t("group.manageAi")}</Link>}
 <section className="section panel crew-live-model-settings" id="live-model-settings">
  <div className="section-head"><h2>{t("group.modelHeading")}</h2><small>{t("group.modelShared")}</small></div>
  {canChooseModel&&<label style={{display:"grid",gap:8,maxWidth:440}}>
   <span>{t("group.modelIntro")}</span>
   <select value={admin&&experimental?EXPERIMENTAL_LIVE_MODEL:liveModel} onChange={e=>{
    if(e.target.value===EXPERIMENTAL_LIVE_MODEL){if(admin)setExperimental(writeAdminLiveModel(false));setLiveModel(e.target.value);return}
    if(admin)setExperimental(writeAdminLiveModel(false));
    setLiveModel(e.target.value as typeof liveModel);
   }} style={{width:"100%",padding:"12px",borderRadius:10,border:"1px solid #cbd5e1",background:"var(--surface,#fff)",color:"inherit"}}>
    <option value="gemini-3.8-live">Gemini 3.8 Live</option>
    <option value="gemini-3.1-flash-live-preview">Gemini 3.1 Flash Live (Preview)</option>
    <option value={EXPERIMENTAL_LIVE_MODEL}>Gemini 4 Live (Default)</option>
   </select>
  </label>}
  <p className="meta">{english?"Gemini 4 Live is the default for new sessions, including free trial. Other selections apply to your own API key.":"Gemini 4 Live 為新通話及免費試用的預設模型。其他模型僅適用於自備 API Key。"}</p>
  <p className="meta" style={{marginTop:10}}>{english
   ?"Takes effect in the next voice session and voice preview. No silent fallback to a different model, so comparisons are reliable. Older preview model availability depends on Google and your API key."
   :"下次開啟老師、朋友的語音對話或角色試聽時生效。不會暗中切換其他模型，方便實際 A/B 比較。舊版預覽模型是否可用，取決於 Google 及你的 API Key。"}</p>
 </section>
  </div>
 </details>}
 </div>
 {showOverview&&<div className="crew-settings-footer"><BuildVersion/></div>}
</div>;
}
