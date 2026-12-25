import {PAGE_GUIDE,READING_GUIDE,readingSession} from "./readingCompanion";
import {effectiveSpeakingLevel} from "./speakingLevelMemory";
import {personalMemoryEnabled} from "./studentMemory";
import "../../../features/teacher/textbook/styles.css";
import {normalizeLiveVoice,voiceIdentityPrompt} from "../live/voiceIdentity";
import {buildAccentPrompt,buildPacePrompt,readRegionalPreference,writeRegionalPreference,type RegionalPreference} from "./teacherAccent";
import {teacherLanguageRule,teacherLanguageReminder,unexpectedTeacherKorean} from "./teacherLanguage";
import{useCallback,useEffect,useMemo,useRef,useState}from"react";import{Navigate,useNavigate,useLocation}from"react-router-dom";import{useTranslation}from"react-i18next";import{trackUsageEvent}from"../analytics/usage";import{ensureTeacherServices,geminiKey}from"../lib/runtime";import{useLiveSession}from"../live/useLiveSession";import{useTeacherStore}from"../store/teacherStore";import{MaterialLiveCamera}from"./MaterialLiveCamera";import{getTeacherProfile,teacherIdentityPrompt}from"./teacherProfiles";
import {TextbookCallHeader,TextbookCallPanel,textbookCallActive} from "./TextbookCallView";
import {useTeacherCallDisplay} from "./TeacherConversationSettings";
import {useAuxiliaryLiveSession} from "../live/useAuxiliaryLiveSession";
import {useCallSpeechMode} from "../live/useCallSpeechMode";
import {flushSync} from "react-dom";
import {Icon} from "../components/Icon";
import {Arrow} from "../components/Arrow";
import {cameraCompanionEntryCopy,CAMERA_COMPANION_PREVIEW_ENTRY,CAMERA_COMPANION_HOME_ENTRY,CAMERA_COMPANION_HOME_ROUTE,CAMERA_COMPANION_SIGN_IN_ROUTE} from "./cameraCompanionEntry";
import {fetchAccountSession} from "../lib/accountSession";
import {GuestLiveStarter} from "../live/GuestLiveStarter";
type Img={data:string;mimeType:string;preview:string;width:number;height:number;bytes:number};type LessonSession={id:string;targetLanguage:string;level:string;images:Img[];plan:any;currentPage:number};
export function TextbookPage(){return <Navigate to="/teacher/live?intent=continue&camera=1" state={{startVoice:true}} replace/>}
export function LegacyTextbookPage(){const navigate=useNavigate(),location=useLocation(),entry=new URLSearchParams(location.search).get("entry"),routeFiles=(location.state as {textbookFiles?:File[]}|null)?.textbookFiles;const{t,i18n}=useTranslation(["lesson","teacher","voice","friends"]);const cameraPreview=entry===CAMERA_COMPANION_PREVIEW_ENTRY,cameraHome=entry===CAMERA_COMPANION_HOME_ENTRY||entry==="camera";const [previewTitle,previewHint,previewStart]=cameraCompanionEntryCopy(i18n.resolvedLanguage||i18n.language);const[draft,setDraft]=useState<Img[]>([]),[session,setSession]=useState<LessonSession|null>(null),[current,setCurrent]=useState(0),[last,setLast]=useState<LessonSession|null>(null),[busy,setBusy]=useState(false),[ready,setReady]=useState(false);const[inputKey,setInputKey]=useState(0),[mode,setMode]=useState<"choose"|"camera"|"photos">(entry==="photos"||entry==="resume"?"photos":"choose");const[lang,setLang]=useState(localStorage.getItem("crew_textbook_target")||"英文"),[level,setLevel]=useState(localStorage.getItem("crew_textbook_level")||"B1-B2");const teacherProfile=useTeacherStore(s=>s.teacherProfile),voice=useTeacherStore(s=>s.voice),profile=getTeacherProfile(teacherProfile),sentRef=useRef("");
 const [callRequested,setCallRequested]=useState(false),[picking,setPicking]=useState(false),[sourceError,setSourceError]=useState("");
 const operation=useRef(0),entryHandled=useRef("");
 const [memberOwner,setMemberOwner]=useState<string>();
 const [memberCamera,setMemberCamera]=useState(false),[memberGranted,setMemberGranted]=useState(false);
 const [auxiliaryToken,setAuxiliaryToken]=useState<string>();
 const memberAutoStarted=useRef(false);
 const memberAutoStart=()=>{if(memberAutoStarted.current)return false;memberAutoStarted.current=true;return true};
 const memberGate=memberCamera&&!memberGranted;

 const cancelOperation=useCallback(()=>{operation.current++},[]);
 useEffect(()=>{trackUsageEvent("textbook_open");return cancelOperation},[cancelOperation]);
 useEffect(()=>{if((cameraPreview||cameraHome)&&!callRequested)return;let active=true;void ensureTeacherServices().then(async()=>{const x=await window.CrewTextbookStore?.last();if(active){if(x)setLast(x);setReady(true)}}).catch(()=>{if(active)setReady(false)});return()=>{active=false}},[cameraPreview,cameraHome,callRequested]);
 const page=session?.plan?.pages?.[current]||{},image=session?.images?.[current];
 const {nativeLanguage,teachingMode,learnerSpeakingLevel,speakingPace,targetLanguage,languageStyle,accentStrength,customAccent}=useTeacherStore();
 const language=session?.targetLanguage||lang;
 const [regionOverride,setRegionOverride]=useState<{language:string;preference:RegionalPreference}|null>(null);
 const display=useTeacherCallDisplay();
 const region=language===targetLanguage?{region:languageStyle,strength:accentStrength,custom:customAccent}:regionOverride?.language===language?regionOverride.preference:readRegionalPreference(localStorage,language,"teacher");
 const changeRegion=(preference:RegionalPreference)=>{
  if(language===targetLanguage){const store=useTeacherStore.getState();store.setLanguageStyle(preference.region);store.setCustomAccent(preference.custom)}
  else{writeRegionalPreference(localStorage,language,"teacher",preference);setRegionOverride({language,preference})}
 };
 const speakingLevel=effectiveSpeakingLevel(language,learnerSpeakingLevel,personalMemoryEnabled());
 const languageDirective=teacherLanguageReminder(language,nativeLanguage,teachingMode,speakingLevel)+"\n"+buildPacePrompt(speakingPace);
 const {region:accentRegion,strength:regionStrength,custom:regionCustom}=region;
 const delivery=useMemo(()=>{
  return [voiceIdentityPrompt("teacher",profile.id,language),buildAccentPrompt(language,accentRegion,regionStrength,regionCustom),buildPacePrompt(speakingPace),teacherLanguageRule(language,nativeLanguage,teachingMode,speakingLevel)].filter(Boolean).join("\n");
 },[language,accentRegion,regionStrength,regionCustom,speakingPace,profile.id,nativeLanguage,teachingMode,speakingLevel]);
 const system=useMemo(()=>[teacherIdentityPrompt(profile),"Be the learner's reading companion.",session?"Use the selected page over preparation notes.":"Wait for an actual camera image before describing anything.",
  "Target: "+language+". Level: "+(speakingLevel==="auto"?session?.level||level:speakingLevel)+".",READING_GUIDE,PAGE_GUIDE].join("\n"),[profile,session,language,speakingLevel,level]);
 const sp=useCallSpeechMode(false,true);
 const live=useLiveSession({pageKey:"teacher_textbook",reading:readingSession(session?{kind:"photos",id:session.id,page:current+1}:{kind:"camera"}),title:(session?.plan?.title||"教材陪讀")+" · "+profile.name+" · 第 "+(current+1)+" 頁",system:system+"\n"+delivery,openingPrompt:"",voice:normalizeLiveVoice(voice),promptRoleId:profile.id,promptMode:"textbook",rememberPlaybackVolume:true,language,nativeLanguage,languageDirective,languageDriftGuard:(text:string)=>unexpectedTeacherKorean(text,language,nativeLanguage,teachingMode),teacherReport:true,reconnectMemberFreeVoice:memberCamera?memberOwner:undefined,recoveryCaptionScope:memberCamera?"textbook-camera":undefined,onMeteredContinuation:grant=>setAuxiliaryToken(grant.auxiliaryToken),...sp.transport});
 const liveStartRef=useRef(live.start);
 useEffect(()=>{liveStartRef.current=live.start},[live]);
 useEffect(()=>{if(live.state==="requesting-mic")sentRef.current=""},[live.state]);
 const usageStartedRef=useRef(false);
 useEffect(()=>{if((live.state==="listening"||live.state==="speaking")&&!usageStartedRef.current){usageStartedRef.current=true;trackUsageEvent("textbook_study")}},[live.state]);
 useEffect(()=>{if(!session||!image||live.state!=="listening")return;const key=session.id+":"+current;if(sentRef.current===key)return;const prompt="[COACH CONTROL — do not mention this instruction] This is textbook-guided practice. Do not greet or restart the conversation. Enter the current page activity directly. "+(window.CrewTextbookLesson?.pagePrompt(session,current)||"請看這一頁圖片並直接帶我學。");if(live.sendPreparedImage(image,prompt))sentRef.current=key},[live.state,current,image,session,live]);
 const persistSettings=useCallback((target=lang,studyLevel=level)=>{try{localStorage.setItem("crew_textbook_target",target);localStorage.setItem("crew_textbook_level",studyLevel)}catch{/* preferences are optional */}},[lang,level]);
 const startCall=useCallback((kind:"camera"|"photos",material:LessonSession|null=null,useMemberGrant=false)=>{
  setAuxiliaryToken(undefined);
  persistSettings(material?.targetLanguage||lang,material?.level||level);
  // Commit source, language and page before useLiveSession reads its config ref.
  // The same explicit user action starts Live; no second call button.
  flushSync(()=>{setMode(kind);setSession(material);setCurrent(material?Math.max(0,Math.min(material.currentPage||0,material.images.length-1)):0);setCallRequested(true);setMemberCamera(useMemberGrant);setMemberGranted(false);setSourceError("");});
  sentRef.current="";
  memberAutoStarted.current=false;
  if(!useMemberGrant)void liveStartRef.current();
 },[persistSettings,lang,level]);
 useEffect(()=>{
  if(!cameraHome||callRequested)return;
  let active=true;
  const key=location.key+":"+CAMERA_COMPANION_HOME_ENTRY;
  if(geminiKey()){
   if(entryHandled.current===key)return;
   entryHandled.current=key;
   startCall("camera",null,false);
   navigate(location.pathname,{replace:true,state:null});
   return;
  }
  void fetchAccountSession().then(account=>{
   if(!active||entryHandled.current===key)return;
   if(!account.enabled||!account.user?.id){navigate(CAMERA_COMPANION_SIGN_IN_ROUTE,{replace:true});return}
   entryHandled.current=key;
   setMemberOwner(account.user.id);
   startCall("camera",null,!geminiKey());
   navigate(location.pathname,{replace:true,state:null});
  }).catch(()=>{if(active)navigate(CAMERA_COMPANION_SIGN_IN_ROUTE,{replace:true})});
  return()=>{active=false};
 },[cameraHome,callRequested,location.key,location.pathname,navigate,startCall]);
 // Every camera entry uses the same BYOK or signed-in platform grant path.
 const startCamera=()=>navigate(CAMERA_COMPANION_HOME_ROUTE,{replace:true});
 const add=useCallback(async(files:FileList|File[]|null)=>{
  if(!files?.length||!ready||picking||busy)return;
  const id=++operation.current,list=Array.from(files).slice(0,4-draft.length),next=[...draft];
  setMode("photos");setPicking(true);setSourceError("");
  try{
   for(const f of list){const img=await window.CrewLiveUI?.prepareImage(f,{maxSide:1600,quality:.84});if(img)next.push(img)}
   if(operation.current===id){setDraft(next);setInputKey(x=>x+1)}
  }catch(error){if(operation.current===id)setSourceError(error instanceof Error?error.message:String(error))}
  finally{if(operation.current===id)setPicking(false)}
 },[ready,picking,busy,draft]);
 useEffect(()=>{if(!ready||!entry||!["photos","resume"].includes(entry))return;if(entry==="resume"&&!last)return;const key=location.key+":"+entry;if(entryHandled.current===key)return;entryHandled.current=key;if(entry==="photos"){setMode("photos");if(routeFiles?.length)void add(routeFiles.slice(0,4))}else if(last)startCall("photos",last);navigate(location.pathname,{replace:true,state:null})},[ready,entry,last,location.key,location.pathname,routeFiles,navigate,startCall,add]);
 async function createMaterial(){
  if(!draft.length||busy||picking||!window.CrewTextbookStore||!window.CrewDB)return;
  const id=++operation.current;
  setBusy(true);setSourceError("");persistSettings();
  try{
   const s:LessonSession={id:window.CrewDB.id("textbook"),targetLanguage:lang,level,images:draft.slice(),plan:null,currentPage:0};
   await window.CrewTextbookStore.save(s);
   if(operation.current!==id)return;
   setLast(s);
   startCall("photos",s);
  }catch(error){if(operation.current===id)setSourceError(error instanceof Error?error.message:String(error))}
  finally{if(operation.current===id)setBusy(false)}
 }
 async function move(i:number,d:number){const n=i+d;if(n<0||n>=draft.length)return;const a=draft.slice(),[x]=a.splice(i,1);a.splice(n,0,x);setDraft(a)}
 async function setPage(n:number){if(!session)return;const idx=Math.max(0,Math.min(n,session.images.length-1));setCurrent(idx);sentRef.current="";session.currentPage=idx;await window.CrewTextbookStore?.save(session)}
 async function completeMaterial(){if(!session)return;await live.stop(true);await window.CrewTextbookStore?.remove?.(session.id);setLast(null);setSession(null);setDraft([]);sentRef.current="";navigate("/learn",{replace:true});}
 useAuxiliaryLiveSession(callRequested&&textbookCallActive(live.state),false,auxiliaryToken);
 const active=textbookCallActive(live.state),immersive=callRequested||active||live.state==="error";
 const endingRef=useRef(false);
 const endAndReturn=async()=>{if(endingRef.current)return;endingRef.current=true;try{await live.stop(true)}finally{navigate("/learn",{replace:true})}};
 const goBack=()=>{if(cameraPreview&&!immersive){navigate("/",{replace:true});return}if(immersive||mode==="choose"){void endAndReturn();return}cancelOperation();setBusy(false);setPicking(false);setSourceError("");setSession(null);setMode("choose")};
 if((cameraHome||!ready)&&!cameraPreview&&!callRequested)return <div className="spa-loading">{t("textbook.loading")}</div>;
 return <div className={"textbook-workspace"+(immersive?" friend-live-page teacher-call-page":"")} data-call={immersive?"true":undefined}>
 <TextbookCallHeader live={live} profile={profile} language={language} level={session?.level||level} region={region} onRegion={changeRegion} translationEnabled={display.enabled} onTranslationToggle={display.toggle} onEnd={goBack} immersive={immersive}/>
 <div className={"textbook-call-stage"+(immersive?" friend-phone-stage":"")}>
 <div className="textbook-material-scroll">
 {!immersive&&!session&&<details className="textbook-source-preferences"><summary>{t("textbook.targetLanguage")} · {t("textbook.level")}</summary><div className="two"><label><span className="label">{t("textbook.targetLanguage")}</span><select className="field" disabled={busy||picking} value={lang} onChange={e=>setLang(e.target.value)}>{["英文","日文","韓文","西班牙文","法文"].map(v=><option key={v} value={v}>{t("friends:languages."+v)}</option>)}</select></label><label><span className="label">{t("textbook.level")}</span><select className="field" disabled={busy||picking} value={level} onChange={e=>setLevel(e.target.value)}><option>A1-A2</option><option>B1-B2</option><option>C1+</option></select></label></div></details>}
 {mode==="choose"&&!callRequested&&cameraPreview&&<section className="textbook-panel section" aria-labelledby="camera-companion-preview-title">
  <h2 id="camera-companion-preview-title">{previewTitle}</h2>
  <p>{previewHint}</p>
  <div className="textbook-source-actions"><button type="button" className="btn" onClick={startCamera}>{previewStart}</button></div>
 </section>}
 {mode==="choose"&&!callRequested&&!cameraPreview&&<>
  <section className="textbook-source-picker" aria-label={t("textbook.modeLabel")}>
   <button type="button" className="textbook-source-card" onClick={startCamera}><span className="textbook-source-icon"><Icon name="eye"/></span><span className="textbook-source-copy"><strong>{t("textbook.modeCamera")}</strong><small>{t("textbook.camera.placeholderCopy")}</small></span><Arrow direction="right"/></button>
   {draft.length?<button type="button" className="textbook-source-card" onClick={()=>setMode("photos")}><span className="textbook-source-icon"><Icon name="image"/></span><span className="textbook-source-copy"><strong>{t("textbook.pickImagesAria")}</strong><small>{t("textbook.empty")}</small></span><Arrow direction="right"/></button>:<label className="textbook-source-card textbook-upload"><span className="textbook-source-icon"><Icon name="image"/></span><span className="textbook-source-copy"><strong>{t("textbook.pickImagesAria")}</strong><small>{t("textbook.empty")}</small></span><Arrow direction="right"/><input key={inputKey} className="textbook-file-input" type="file" accept="image/*" multiple aria-label={t("textbook.pickImagesAria")} disabled={draft.length>=4||busy||picking} onChange={e=>void add(e.target.files)}/></label>}
  </section>
  {last&&<div className="textbook-resume"><div><strong>{t("textbook.resume")}</strong><small>{last.plan?.title||t("textbook.myMaterial")} · {t("textbook.pageOf",{page:(last.currentPage||0)+1,total:last.images.length})}</small></div><button className="btn small" onClick={()=>startCall("photos",last)}>{t("textbook.continue")}</button></div>}
 </>}
 {memberGate&&<GuestLiveStarter role="teacher" memberOnly teacherAuxiliary allowPaid autoStart={memberAutoStart} onGrant={async grant=>{setAuxiliaryToken(grant.auxiliaryToken);setMemberGranted(true);await live.start(grant)}}/>}
 {callRequested&&mode==="camera"&&!memberGate&&<MaterialLiveCamera live={live}/>}
 {sourceError&&<p className="vision-error" role="alert">{sourceError}</p>}
 {!session?(mode==="photos"&&<section className="textbook-panel section"><div className="section-head"><h2>{t("textbook.materials")}</h2><small>{draft.length} / 4</small></div><div className="textbook-toolbar"><label className="btn secondary textbook-upload"><span>{t("textbook.pickImages")}</span><input key={inputKey} className="textbook-file-input" type="file" accept="image/*" multiple aria-label={t("textbook.pickImagesAria")} disabled={draft.length>=4||busy||picking} onChange={e=>void add(e.target.files)}/></label></div>
 <div className="textbook-pages" aria-busy={picking}>{picking?<div className="textbook-empty" role="status">{t("textbook.loading")}</div>:draft.length?draft.map((img,i)=><div className="textbook-page-row" key={img.preview+i}><img src={img.preview} alt={t("textbook.materialN",{n:i+1})}/><div><strong>{t("textbook.materialN",{n:i+1})}</strong></div><div className="textbook-order"><button disabled={busy||i===0} onClick={()=>void move(i,-1)}>↑</button><button disabled={busy||i===draft.length-1} onClick={()=>void move(i,1)}>↓</button><button disabled={busy} onClick={()=>setDraft(draft.filter((_,x)=>x!==i))}>×</button></div></div>):<div className="textbook-empty">{t("textbook.empty")}</div>}</div>
 <div className="textbook-source-actions"><button className="btn" disabled={!draft.length||busy||picking} onClick={()=>void createMaterial()}>{busy?t("textbook.loading"):t("voice:controls.start")}</button></div></section>):
 <section className="textbook-panel section"><div className="textbook-plan-head"><div><span className="kicker">{t("textbook.ready")}</span><h2>{session.plan?.title||t("textbook.kicker")}</h2><p className="textbook-objective">{session.plan?.objective}</p></div><button className="btn secondary small" disabled={callRequested||active} onClick={()=>{setMode("photos");setSession(null);setDraft([])}}>{t("textbook.repick")}</button></div><div className="textbook-study"><div><img src={image?.preview} alt={t("textbook.materialN",{n:current+1})}/><div className="textbook-stepnav"><button className="btn secondary small" disabled={current===0} onClick={()=>void setPage(current-1)}>{t("textbook.prev")}</button><span className="pill">{current+1} / {session.images.length}</span>{current===session.images.length-1?<button className="btn small" disabled={!callRequested} onClick={()=>void completeMaterial()}>{t("textbook.finish")}</button>:<button className="btn secondary small" onClick={()=>void setPage(current+1)}>{t("textbook.next")}</button>}</div></div>{session.plan&&<div className="textbook-notes"><details className="textbook-study-details"><summary>{t("textbook.focus")}</summary>{immersive&&session.plan?.objective&&<p className="textbook-expanded-objective">{session.plan.objective}</p>}<div className="textbook-note"><b>{t("textbook.focus")}</b><p>{page.summary||t("textbook.focusFallback")}</p></div><div className="textbook-note"><b>{t("textbook.keywords")}</b><div className="keyword-row">{(page.keywords||[t("textbook.keywordsFallback")]).map((k:string)=><span className="keyword" key={k}>{k}</span>)}</div></div><div className="textbook-note"><b>{t("textbook.question")}</b><p>{page.question}</p></div><div className="textbook-note"><b>{t("textbook.practice")}</b><p>{page.practice}</p></div></details></div>}</div></section>}
 </div>
 {callRequested&&!memberGate&&<TextbookCallPanel onEnd={endAndReturn} live={memberCamera?{...live,start:async()=>{memberAutoStarted.current=false;setAuxiliaryToken(undefined);setMemberGranted(false)}}:live} profile={profile} language={language} translationEnabled={display.enabled} guestAuxiliary={Boolean(auxiliaryToken)} manualSpeaking={sp.manual} speechMode={sp.switcher(live)} statusLabel={sp.status(live)} blocked={sp.blocked(live)}/>}
 </div></div>}
