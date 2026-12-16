import{Room,roomOpening}from"./Room";
import{usePortalNavigate as nav}from"../pages/portalJourney";
import{useVoiceEntryStart}from"../live/useVoiceEntryStart";
import{usePhotoPreview}from"../live/CallPhotoPreview";
import{FriendHomePhoto,useFriendHomePhoto}from"../friends/FriendHomePhoto";
import{useAvatarBridge}from"./useAvatarBridge";
import{courseMission,previousCall,useTeacherCallMaterials,type TeacherCallMaterials}from"./teacherCallMaterials";
import {liveCoursePolicy,liveCourseOpening} from "./liveCourseGuide";
import {usePersonalizedPractice} from "./usePersonalizedPractice";
import {TeacherNativeCourseGate} from "./TeacherNativeCourseGate";
import{TopicCourseGate}from"./TopicCourseGate";
import{LiveCourseProgress}from"./LiveCourseProgress";
import{TeacherConversationSettings,TeacherConversationSummary,useTeacherCallDisplay}from"./TeacherConversationSettings";
import{useCallSpeechMode}from"../live/useCallSpeechMode";
import{DEFAULT_TEACHER_OPENING,REVIEW_TEACHER_OPENING,teacherReviewPolicy,teacherResumeOpening,teacherRoleplayOpening,TEACHER_CURRENT_FACTS}from"./teacherOpeningPrompts";
import{useInlineTeacherBoard,visualReplyProps,InlineTeacherBoardMenu}from"./InlineTeacherBoard";
import{LiveComposer,useCallComposerDock}from"../live/LiveComposer";
import{useFriendTextViewport}from"../friends/useFriendTextViewport";
import{teacherCallStatusKey,teacherPresenceState}from"./teacherCallStatus";
import{Arrow}from"../components/Arrow";
import {useAuxiliaryLiveSession} from "../live/useAuxiliaryLiveSession";
import{useSuggestedReplies}from"../live/useSuggestedReplies";
import{GroundingSources}from"../live/GroundingSources";
import{TeacherLiveQuickActions}from"./TeacherLiveQuickActions";
import{fortuneSpeakingOpening,fortuneSpeakingPolicy,readFortuneSpeakingContext,type FortuneSpeakingKind}from"./fortuneSpeaking";
import{effectiveSpeakingLevel}from"./speakingLevelMemory";
import{trackUsageEvent,sessionDurationDetail}from"../analytics/usage";
import{conversationIntent,conversationOpening}from"./conversationIntent";
import{useTeacherMemory}from"./useTeacherMemory";
import{voiceIdentityPrompt,normalizeLiveVoice}from"../live/voiceIdentity";
import{personalMemoryEnabled,hasMeaningfulLearnerSpeech,rememberTeacherConversation}from"./studentMemory";
import{recordCompletedTutorSession}from"./teacherPracticeHistory";
import{consumeReviewFocus,markReviewPracticed}from"./learningReview";
import{useEffect,useMemo,useRef,useState}from"react";import{Link,Navigate,useSearchParams}from"react-router-dom";
import{LiveControls,ResumeGate}from"../live/LiveControls";import{GuestLiveStarter}from"../live/GuestLiveStarter";import{GuestTrialFinish}from"../live/GuestTrialExperience";
import{PinyinHint}from"./PinyinHint";
import{DesktopLivePanel,TeacherProfilePicker}from"./LazyLivePanels";import{useLiveSession}from"../live/useLiveSession";
import{vocabularyLevel,geminiKey}from"../lib/runtime";import{useTeacherStore}from"../store/teacherStore";
import{getTeacherProfile}from"./teacherProfiles";
import{buildPacePrompt}from"./teacherAccent";
import{buildTeacherSessionPolicy}from"./teacherPolicy";
import{useTeacherLiveEntryOptions}from"./useTeacherLiveEntryOptions";
import{TeacherLiveTools,inputDock}from"./TeacherLiveTools";
import{TeacherLiveResults, type VoicePracticeResult}from"./TeacherLiveResults";
import{legacyMissionsJa,legacyMissions}from"./legacyMissions";
import{customScenarioMission}from"./customScenario";
import{FriendCallMenu,FriendCallMenuTrigger}from"../friends/FriendCallMenu";
import{useDesktopHistory,TeacherCallHeaderButtons,TeacherHeaderIdentity,TeacherCallReconnect,TeacherPrecallPortrait}from"./TeacherCallHeaderButtons";
import{FriendCallControls,FriendCallEnd,CallStatus}from"../friends/FriendCallControls";
import{FriendCallCaptions}from"../friends/FriendCallCaptions";
import{FriendVoiceMute}from"../friends/FriendVoiceMute";
import{FriendChatHistory}from"../friends/FriendChatHistory";
import"../friends/friendCall.css";import"./teacherCall.css";
import{useTranslation}from"react-i18next";import"./boardEntry.css";import{teacherLanguageReminder,unexpectedTeacherKorean}from"./teacherLanguage";import{TeacherAvatar}from"./TeacherAvatar";
export function TeacherLivePage(){const [params]=useSearchParams(),materials=useTeacherCallMaterials();if(params.has("emperor"))return <Navigate to="/teacher/scenarios" replace/>;if(params.has("material")&&!materials.material)return <Navigate to="/learn" replace/>;return <TopicCourseGate lesson={materials.course}><TeacherNativeCourseGate lesson={materials.course}>{hint=><TeacherLiveSession {...materials} nativeHint={hint}/>}</TeacherNativeCourseGate></TopicCourseGate>}
function TeacherLiveSession({course,courseApi:api,grammarApi:grammar,news,customScenario,material,nativeHint}:TeacherCallMaterials&{nativeHint:string}){
 const [guestAuxiliaryToken,setGuestAuxiliaryToken]=useState<string>(),[granted,setGranted]=useState(false),[visualGranted,setVisualGranted]=useState(false);
 const {t,i18n:locale}=useTranslation(["lesson","teacher"]);const english=locale.language==="en",zh=locale.language==="zh-TW";
 const navigate=nav(),endRequestedRef=useRef(false),usageSentRef=useRef(false),usageStartedRef=useRef(false),memoryCheckpointRef=useRef(false);
 const[p]=useSearchParams(),s=useTeacherStore(),courseSavedRef=useRef(false),[picker,setPicker]=useState(false),[courseResult,setCourseResult]=useState<VoicePracticeResult|null>(null),[finishError,setFinishError]=useState(false);
 const[endingCourse,setEndingCourse]=useState(false),[leavingCall,setLeavingCall]=useState(false);
 const [callOptions,setCallOptions]=useState(false), [historyOpen,setHistoryOpen]=useDesktopHistory();
 const profile=getTeacherProfile(s.teacherProfile),legacyMission=customScenario?customScenarioMission(customScenario,t("teacher:customScenario.title"),t("teacher:customScenario.goal")):(locale.resolvedLanguage==="ja"?legacyMissionsJa:legacyMissions)[p.get("mission")||""]||null,mission=course?courseMission(course,api!,locale.resolvedLanguage||"en"):legacyMission,scene=p.get("scene")||mission?.scene||"",previous=previousCall(p);
 useEffect(()=>{document.body.className="teacher-theme session-page";return()=>{document.body.className=""}},[]);
 const fortuneKind:FortuneSpeakingKind|null=p.get("fortune")==="reading"?"reading":p.get("fortune")==="daily"?"daily":p.get("fortune")==="culture"?"culture":null;
 const[fortuneContext]=useState(()=>fortuneKind==="reading"?readFortuneSpeakingContext():null);
 const intent=conversationIntent(p.get("intent"),"teacher");
 const isReview=(p.get("intent")==="review"||!!news)&&!course&&!fortuneKind;
 const grammarId=p.get("grammar")||p.get("material")||"";
 const grammarReturn=news?.returnHref||material?.returnHref,grammarTitle=news?.title||(zh?material?.titleZh:material?.titleEn);
 const returnFromGrammar=()=>navigate(grammarReturn||"/learn",{replace:true,state:{grammarScroll:grammar?.grammarScroll(p.get("scroll"))??null}});
 const [reviewFocus]=useState(()=>news?.title||(material?material.titleEn:isReview?consumeReviewFocus(s.targetLanguage):""));
 const isGuidedCourse=Boolean(course&&(p.get("mode")==="guided-course"||course.specialty)&&!fortuneKind);
 const personalized=Boolean(isGuidedCourse&&course&&p.get("plan")==="1"&&s.targetLanguage==="英文");
 const planPractice=usePersonalizedPractice(personalized?course!.id:null);
 const isRoleplay=!isGuidedCourse&&!isReview&&!fortuneKind&&intent!=="continue"&&(Boolean(mission)||s.conversationMode==="scenario");
 const sp=useCallSpeechMode(!course&&!mission&&!isRoleplay&&!isReview&&!fortuneKind,true);
 const mode=isGuidedCourse||isReview?"practice":intent==="continue"?"natural":s.conversationMode;
 const quiet=!fortuneKind&&!isRoleplay&&mode==="natural";
 const effectiveLevel=effectiveSpeakingLevel(s.targetLanguage,s.learnerSpeakingLevel,personalMemoryEnabled());
 const languageDirective=useMemo(()=>teacherLanguageReminder(s.targetLanguage,s.nativeLanguage,isRoleplay?"immersion":s.teachingMode,effectiveLevel)+"\n"+buildPacePrompt(s.speakingPace),[s.targetLanguage,s.nativeLanguage,s.teachingMode,effectiveLevel,isRoleplay,s.speakingPace]);
 const system=useMemo(()=>(buildTeacherSessionPolicy({
  language:s.targetLanguage,scene:scene||"日常生活",goals:mission?.goals||[],
  rolePrompt:mission?.rolePrompt,mode:isRoleplay?"roleplay":"tutor",
  profile,teachingMode:s.teachingMode,conversationMode:mode,spokenCorrections:!fortuneKind,
  languageStyle:s.languageStyle,accentStrength:s.accentStrength,customAccent:s.customAccent,speakingPace:s.speakingPace,nativeLanguage:s.nativeLanguage,level:vocabularyLevel(),learnerSpeakingLevel:effectiveLevel
 })+(isRoleplay?"":voiceIdentityPrompt("teacher",profile.id,s.targetLanguage,s.languageStyle==="auto"?undefined:"auto"))+(fortuneKind?fortuneSpeakingPolicy(fortuneKind,fortuneContext):"")+(news?news.policy:material?"\n"+material.policy:isReview?
  teacherReviewPolicy(reviewFocus):"")),[s.targetLanguage,s.teachingMode,effectiveLevel,mode,s.languageStyle,s.accentStrength,s.customAccent,s.speakingPace,s.nativeLanguage,scene,profile,mission?.rolePrompt,mission?.goals,isRoleplay,fortuneKind,fortuneContext,isReview,reviewFocus,material,news]);
 const homePhoto=useFriendHomePhoto(p.get("from")==="home-photo"&&p.get("intent")==="continue"&&!course&&!mission&&!fortuneKind&&!material&&!news&&!scene);
 const photoPrecall=Boolean(homePhoto.file&&!homePhoto.confirmed);
 const room=scene==="Bedroom"&&s.targetLanguage==="英文"&&!mission&&!material&&!news&&!fortuneKind&&!isReview&&!intent;
 const opening=room?roomOpening:fortuneKind
  ?fortuneSpeakingOpening(fortuneKind,fortuneContext)
  :news
  ?news.opening
  :material
  ?material.opening
  :isReview
  ?REVIEW_TEACHER_OPENING
  :previous?.turns?.length
  ?teacherResumeOpening(previous.turns)
  :isGuidedCourse&&course
   ?liveCourseOpening(course)
  :isRoleplay
   ?teacherRoleplayOpening(mission?.title||scene||"selected")
   :intent==="continue"
    ?conversationOpening(intent,"teacher")
    :DEFAULT_TEACHER_OPENING;
 const display=useTeacherCallDisplay(),replyHints=useSuggestedReplies({language:s.targetLanguage,nativeLanguage:s.nativeLanguage,guestAuxiliary:Boolean(guestAuxiliaryToken)});
 const inlineBoard=useInlineTeacherBoard(!isRoleplay&&!fortuneKind&&(!course||isGuidedCourse),s.targetLanguage,quiet&&!course&&!mission&&s.targetLanguage==="英文");
 const visualMode="reply";
 const visualFallback=isGuidedCourse&&course?"\n"+liveCoursePolicy(course,false,nativeHint):"";
 const visualPolicy=inlineBoard.policy+(isGuidedCourse&&course?"\n"+liveCoursePolicy(course,true,nativeHint):"");
 const memory=useTeacherMemory(profile.id,s.targetLanguage,!isRoleplay&&!fortuneKind&&!isGuidedCourse&&!isReview,inlineBoard,memoryCheckpointRef);
 const showVisual=inlineBoard.enabled&&(!!geminiKey()||granted&&visualGranted);
 const baseSystem=(inlineBoard.enabled?"":visualFallback)+(!isRoleplay&&!fortuneKind?TEACHER_CURRENT_FACTS:"");
 const live=useLiveSession({pageKey:"teacher",...sp.transport,promptRoleId:profile.id,promptMode:isRoleplay?"roleplay":isGuidedCourse?"guided-course":isReview?"review":s.teachingMode,rememberPlaybackVolume:true,protectOpening:true,recoveryCaptionScope:homePhoto.enteredWithPhoto?"":JSON.stringify([profile.id,s.targetLanguage,scene,p.get("lesson"),fortuneKind,grammarId,news?.returnHref]),learningFeedback:quiet||personalized,auxiliaryLearningFeedback:!fortuneKind&&!isGuidedCourse&&!isReview,title:(fortuneKind?"命理聊聊":grammarTitle||(isReview?t("learnToday.reviewTitle"):mission?.title||scene||"口說練習"))+" · "+profile.name+" · "+s.targetLanguage,system:system+baseSystem+(homePhoto.file?"\n"+languageDirective:""),openingPrompt:homePhoto.file?"":languageDirective+"\n"+opening,languageDirective,resolveSessionContext:personalized?()=>({system:system+baseSystem+planPractice.guidance(),openingPrompt:languageDirective+"\n"+opening}):undefined,languageDriftGuard:(text:string)=>unexpectedTeacherKorean(text,s.targetLanguage,s.nativeLanguage,isRoleplay?"immersion":s.teachingMode),voice:normalizeLiveVoice(s.voice),language:s.targetLanguage,teacherReport:false,trackSpeakingLevel:!isRoleplay,nativeLanguage:s.nativeLanguage,missions:course?.missions.map(m=>m.titleZh)||[],courseTeaching:isGuidedCourse,roleplay:isRoleplay,conversationFlow:!isRoleplay&&(intent==="continue"||s.conversationMode==="natural")&&!isGuidedCourse?"teacher":fortuneKind?"teacher":undefined,
  teacherVisual:inlineBoard.enabled?{mode:visualMode,policy:visualPolicy,fallbackPolicy:visualFallback,voiceInputEvidence:inlineBoard.conversationFeedback}:undefined,
  onMeteredContinuation:grant=>{setVisualGranted(grant.teacherVisual===visualMode);setGuestAuxiliaryToken(grant.auxiliaryToken)},
  ...memory.config,onToolsUnavailable:inlineBoard.onToolsUnavailable,
  onSessionStart:planPractice.begin,onObservedExchange:planPractice.observe,
  onLearnerTranscript:inlineBoard.observe,onToolDiagnostics:inlineBoard.diagnostics,
  onVisualTurnComplete:inlineBoard.finish,onRecovered:inlineBoard.recover,
  onTurnComplete:(_turn,completedTurns)=>{
   if(_turn.hasValidOutput&&_turn.output?.trim())replyHints.generate(completedTurns);
   if(!usageSentRef.current&&completedTurns.some(turn=>Boolean(turn.input?.trim()&&turn.output?.trim()))){
    usageSentRef.current=true;trackUsageEvent("teacher_conversation");
   }
   if(isRoleplay||memoryCheckpointRef.current||!memory.canSaveProfile())return;
   const snapshot=completedTurns.slice();
   if(!hasMeaningfulLearnerSpeech(snapshot.map(t=>t.input||"").join(" ")))return;
   memoryCheckpointRef.current=true;
   void rememberTeacherConversation(s.targetLanguage,snapshot,geminiKey());
  },
  onSessionFinished:item=>{
   inlineBoard.reset();
   replyHints.reset();
   if(!item)return;
   planPractice.finish(item.durationMs);
   if(item.durationMs>0)trackUsageEvent("teacher_session_end",sessionDurationDetail(item.durationMs));
   if(isReview&&item.turns.filter(t=>Boolean(t.input?.trim())).length>=2&&!news&&!material)markReviewPracticed(s.targetLanguage,reviewFocus);
   if(isRoleplay||!memory.canSaveProfile())return;
   if(memory.needsFinal(item.turns))
    void rememberTeacherConversation(s.targetLanguage,item.turns,geminiKey());
  }});
 const guest=live.guestMode;
 useEffect(()=>{if((live.state==="listening"||live.state==="speaking")&&!usageStartedRef.current){usageStartedRef.current=true;trackUsageEvent("teacher_conversation_start")}},[live.state]);
 useEffect(()=>{if(live.state==="requesting-mic"){courseSavedRef.current=false;setCourseResult(null)}},[live.state]);
 useEffect(()=>{
  if(guest||!usageStartedRef.current||live.state!=="ended"||!course||course.specialty==="writing"||courseSavedRef.current||personalized)return;
  courseSavedRef.current=true;
  setEndingCourse(true);
  setCourseResult({durationMs:live.durationMs,exchanges:api!.completedVoiceExchanges(live.turns),recorded:false});
 },[course,api,live.state,live.durationMs,live.turns,guest,personalized]);
 useEffect(()=>{if(personalized&&live.state==="ended"&&!endRequestedRef.current){endRequestedRef.current=true;setLeavingCall(true);navigate("/learn/plan")}},[personalized,live.state,navigate]);
 const autoStart=useVoiceEntryStart(live,!homePhoto.enteredWithPhoto&&!room&&!sp.available);
 const tutorHistoryRecorded=useRef(false);
 useEffect(()=>{
  if(guest)return;
  if(live.state==="requesting-mic"){tutorHistoryRecorded.current=false;return}
  if(live.state!=="ended"||tutorHistoryRecorded.current)return;
  tutorHistoryRecorded.current=true;
  recordCompletedTutorSession(profile.id,s.targetLanguage,live.durationMs,
   live.turns.filter(turn=>Boolean(turn.input?.trim())).length,isRoleplay);
 },[live.state,live.durationMs,live.turns,profile.id,s.targetLanguage,isRoleplay,guest]);
 const endAndReturn=async(preserve=false)=>{
  if(endRequestedRef.current||endingCourse){
   if(course&&(courseResult||finishError))navigate("/learn");
   return;
  }
  endRequestedRef.current=true;
  if(customScenario||personalized||grammarReturn||guest||course?.specialty==="writing"||!course)setLeavingCall(true);
  if(customScenario){try{await live.stop(true)}finally{navigate("/teacher/course")}return}
  if(personalized){try{await live.stop(true)}finally{navigate("/learn/plan")}return}
  if(grammarReturn){try{await live.stop(true)}catch{}finally{returnFromGrammar()}return}
  if(course&&!usageStartedRef.current&&!live.durationMs&&!live.turns.length&&live.state!=="listening"&&live.state!=="speaking"){courseSavedRef.current=true;tutorHistoryRecorded.current=true;setLeavingCall(true);try{await live.stop(true,preserve)}finally{navigate("/teacher/course/"+course.trackId+"?briefing="+encodeURIComponent(course.id))}return}
  if(guest||course?.specialty==="writing"){try{await live.stop(true,preserve)}finally{navigate("/learn")}return}
  tutorHistoryRecorded.current=true;
  if(course){
   courseSavedRef.current=true;
   setEndingCourse(true);
   setFinishError(false);
   setCourseResult(null);
  }
  try{
   const saved=await live.stop(true,preserve);
   if(saved){
    recordCompletedTutorSession(profile.id,s.targetLanguage,saved.durationMs,
     saved.turns.filter(t=>Boolean(t.input?.trim())).length,isRoleplay);
   }
   if(course){
    const recorded=Boolean(saved&&api!.saveVoicePracticeProgress(course.id,saved.turns));
    setCourseResult({durationMs:saved?.durationMs||0,exchanges:api!.completedVoiceExchanges(saved?.turns||[]),recorded});
   }
  }catch{
   if(course)setFinishError(true);
  }finally{
   if(!course)navigate(fortuneKind?"/teacher/fortune":"/learn");
  }
 };
 const sessionActive=["requesting-mic","connecting","listening","speaking","ending","reporting"].includes(live.state);
 useAuxiliaryLiveSession(sessionActive,false,guestAuxiliaryToken);
 const generateGuestHints=replyHints.generate,resetGuestHints=replyHints.reset;
 useEffect(()=>{if(guestAuxiliaryToken&&sessionActive)generateGuestHints(live.turns)},[guestAuxiliaryToken,sessionActive,live.turns,generateGuestHints]);
 useEffect(()=>{if(!sessionActive&&guestAuxiliaryToken){setGuestAuxiliaryToken(undefined);resetGuestHints()}},[sessionActive,guestAuxiliaryToken,resetGuestHints]);
 const interruptedCaptions=live.state==="error"&&Boolean(live.captionTurns.length||live.input||live.output);
 const presenceState=teacherPresenceState(live),bridge=useAvatarBridge(profile.id,live,sp.available);
 const voiceConnected=live.micEnabled&&(live.state==="listening"||live.state==="speaking");
 const composerDock=useCallComposerDock(voiceConnected&&!endingCourse);
 const pic=sp.available&&!material&&!endingCourse,photo=usePhotoPreview(voiceConnected&&pic,zh,setCallOptions,"teacher",profile);
 const stage=useRef<HTMLElement>(null);
 useFriendTextViewport(true,stage);
 const canRefresh=sp.available&&!guest&&!live.paidVoice&&live.micEnabled&&sessionActive;
 const voiceStatus=sp.status(live)||t(endingCourse?"live.endingTitle":teacherCallStatusKey(live),{name:profile.name});
 const missionNotes=<>
 {mission&&<div className="notice live-mission"><div><b>{t("live.missionGoal")}</b><p>{(course&&!zh?course.missions.map(m=>m.titleEn):mission.goals).join(" · ")}</p></div></div>}
 {isReview&&<div className="notice live-mission"><div><b>{news?(zh?"新聞口說":"News discussion"):material?(zh?"教材講解":"Material lesson"):t("learnToday.reviewTitle")}</b><p>{reviewFocus||t("learnToday.reviewFallback")}</p></div></div>}
 </>;
 const quickActions=<TeacherLiveQuickActions live={live} english={english} sessionActive={sessionActive} isRoleplay={isRoleplay} guestStarted={guest} targetLanguage={s.targetLanguage} languageDirective={languageDirective} guidedCourse={isGuidedCourse}/>;
 const teacherOptions=useTeacherLiveEntryOptions({live,sessionActive,course:!!course,endingCourse,compact:sp.available});
 if(leavingCall)return <main className="session-shell"><p role="status">{t("live.endingTitle")}</p></main>;
 return <><header className="app-header teacher-call-header"><div className="shell inner"><div className="app-brand"><Link className="back-btn" to={customScenario?"/teacher/course":grammarReturn||(fortuneKind?"/teacher/fortune":"/learn")} onClick={e=>{e.preventDefault();void endAndReturn(true)}} aria-label={course?t("briefing.back"):t("voice:controls.end")}><Arrow direction="left" className="crew-arrow--plain"/></Link><TeacherHeaderIdentity live={live} profile={profile} language={s.targetLanguage} connected={voiceConnected&&!endingCourse} movable={pic}/></div><div className="friend-call-header-actions">{voiceConnected&&!endingCourse&&<FriendVoiceMute volume={live.volume} onVolume={live.setVolume} compact/>}{(!sessionActive||endingCourse)&&<CallStatus live={live} state={presenceState} label={voiceStatus}/>}<TeacherCallHeaderButtons live={live} endingCourse={endingCourse} historyOpen={historyOpen} onHistoryToggle={()=>setHistoryOpen(v=>!v)}/><FriendCallMenuTrigger active={true} open={callOptions} label={t("voice:callCaptions.more")} onToggle={()=>setCallOptions(v=>!v)}/>{sessionActive&&!endingCourse&&<FriendCallEnd live={live} onEnd={endAndReturn}/>}</div></div></header>
 <main className="session-shell teacher-call-page friend-live-page" data-course-ended={endingCourse||undefined} data-learn-bridge={bridge||undefined}>
 <div className="desktop-live-workspace teacher-desktop-workspace friend-desktop-workspace"><section ref={stage} className="live-stage teacher-live-stage friend-phone-stage" data-state={live.state} aria-label={t("live.status.idle")}>
   <FriendCallMenu inCall open={callOptions} onClose={()=>setCallOptions(false)} title={t("voice:callCaptions.more")} closeLabel={t("voice:callCaptions.closeMenu")}>
  <div className="friend-call-settings">
   {photo.button}
   {canRefresh&&<TeacherCallReconnect live={live} onClose={()=>setCallOptions(false)}/>}
   {!fortuneKind&&<TeacherConversationSettings live={live} roleplay={isRoleplay} level={effectiveLevel} hints={replyHints} display={display}/>}
   {missionNotes}{teacherOptions}{!sp.available&&quickActions}
   {!isGuidedCourse&&(!sp.available||p.get("qa")==="1")&&<InlineTeacherBoardMenu board={showVisual?inlineBoard:{...inlineBoard,enabled:false}} zh={zh} send={live.sendText} canSend={live.state==="listening"} onRequested={()=>setCallOptions(false)} qa={p.get("qa")==="1"} showLessons={!sp.available}/>}
   {!guest&&<TeacherLiveTools includePace={!!fortuneKind} live={live} store={s} profile={profile} sessionActive={sessionActive} onPickTeacher={()=>setPicker(true)}/>}
  </div>
  <GroundingSources sources={live.searchSources} searchSuggestions={live.searchSuggestions} english={english}/>
  {live.captionTurns.length?<FriendChatHistory turns={live.captionTurns} friendName={profile.name} youLabel={t("voice:friendLive.youLabel")} summary={t("voice:friendLive.historySummary")}/>:null}
 </FriendCallMenu>
{room?<Room draft={live.input} turns={live.captionTurns} compact={composerDock.expanded}/>:<>{!voiceConnected&&!endingCourse&&<div className="live-identity">
   <TeacherPrecallPortrait profile={profile} state={presenceState} hidden={pic}/>
   <h1>{fortuneKind?t("live.fortuneTitle",{name:profile.name}):grammarTitle?grammarTitle:mission?mission.title:t("live.teacherName",{name:profile.name})}</h1>
    {!fortuneKind&&<TeacherConversationSummary roleplay={isRoleplay} onOpen={()=>setCallOptions(true)}/>}
  </div>}</>}
  {isGuidedCourse&&course&&!endingCourse&&<LiveCourseProgress lesson={course} locale={locale.resolvedLanguage||"en"} canSend={live.state==="listening"} send={live.sendControl}/>}
  {!composerDock.expanded&&photo.portrait}
  {homePhoto.file&&<FriendHomePhoto photo={homePhoto} live={live} language={s.targetLanguage} teacher/>}
  <div className="teacher-call-voice-dock">
  {!photoPrecall&&<ResumeGate live={live}>{endingCourse?null
   :!geminiKey()&&!granted?<GuestLiveStarter role="teacher" allowPaid friendMemory={memory.enabled} teacherAuxiliary learningFeedback={quiet||personalized} teacherVisual={inlineBoard.enabled?visualMode:undefined} autoStart={autoStart} onGrant={async grant=>{inlineBoard.reset();setVisualGranted(grant.teacherVisual===visualMode);setGranted(true);resetGuestHints();setGuestAuxiliaryToken(grant.auxiliaryToken);await live.start(grant)}}/>
    :guest&&(live.state==="ended"||live.state==="error")?<GuestTrialFinish expired={live.guestExpired} failed={live.state==="error"} name={profile.name} onRetry={()=>setGranted(false)} metered={live.guestMetered} paid={live.paidVoice}/>
    :sessionActive?<FriendCallControls live={live} onEnd={endAndReturn} keyboard={homePhoto.file?composerDock.button:inputDock(live,profile,composerDock,sp.available,p)} dock={composerDock} manualSpeaking={sp.manual} speechMode={sp.switcher(live)} statusLabel={voiceStatus} header showVoiceBalance/>:<LiveControls live={live.paidVoice?{...live,start:async()=>setGranted(false)}:live} onEnd={endAndReturn} prominentInterrupt interruptLabel={t("live.myTurn")}/>}</ResumeGate>}
  </div>
  {sessionActive||interruptedCaptions?<FriendCallCaptions inlineLearning={inlineBoard.conversationFeedback} {...live.captionMedia} guestAuxiliary={Boolean(guestAuxiliaryToken)} recognitionInterrupted={live.state==="error"} name={profile.name} turns={live.captionTurns} learningFeedback={live.learningFeedback} input={live.input} output={live.output} learningLanguage={s.targetLanguage} nativeLanguage={s.nativeLanguage} speaking={live.state==="speaking"} speakerAvatar={<TeacherAvatar profile={profile} decorative/>} suggestionsEnabled={replyHints.enabled} translationEnabled={display.enabled} completedAssists={replyHints.assists} waitingText={t("voice:callCaptions.waitingForTeacher")} visualReply={showVisual?visualReplyProps(inlineBoard,!zh,live.sendText,live.state==="listening",live.captionTurns,live.input,live.output,s.targetLanguage,undefined,true):undefined} replyExtra={<PinyinHint text={live.output} targetLanguage={s.targetLanguage} mode={s.pronunciationAidMode} teachingMode={s.teachingMode} english={english}/>}/>:null}
  {(sessionActive||interruptedCaptions)&&!endingCourse&&<LiveComposer live={live} blocked={sp.blocked(live)} {...composerDock.composerProps}/>}
 </section>{historyOpen&&!endingCourse&&<DesktopLivePanel kind="teacher" label={profile.name} language={s.targetLanguage} turns={live.captionTurns} input={live.input} output={live.output} state={live.state} pinyinMode={s.pronunciationAidMode} teachingMode={s.teachingMode}/>}</div>
 {endingCourse&&course&&<TeacherLiveResults guidedCourse={isGuidedCourse} course={course} result={courseResult} finishError={finishError}/>}
 </main>{picker&&<TeacherProfilePicker onClose={()=>setPicker(false)}/>}</>
}
