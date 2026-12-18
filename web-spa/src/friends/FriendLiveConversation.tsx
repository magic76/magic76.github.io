import{FriendHomePhoto,useFriendHomePhoto}from"./FriendHomePhoto";
import{usePhotoPreview}from"../live/CallPhotoPreview";
import{useHomeFriendStarters}from"./useHomeFriendStarters";
import{ConversationSummary,LanguageModePicker,LivePacePicker,liveSettingLocked}from"../components/ConversationPreferences";
import{Arrow}from"../components/Arrow";
import{useAuxiliaryLiveSession}from"../live/useAuxiliaryLiveSession";
import{useSuggestedReplies,replyHintsLocked}from"../live/useSuggestedReplies";
import{GroundingSources}from"../live/GroundingSources";
import{LiveSearchAction}from"../live/LiveSearchAction";
import{buildAccentPrompt,buildPacePrompt}from"../teacher/teacherAccent";
import{trackUsageEvent,sessionDurationDetail}from"../analytics/usage";
import{advanceHomeFriendJourney}from"../analytics/homeFriendJourney";
import{normalizeLiveVoice}from"../live/voiceIdentity";
import{useEffect,useMemo,useRef,useState}from"react";
import{useZoePortraitTransition}from"./zoePortraitTransition";
import{DesktopLivePanel}from"../components/DesktopLivePanel";
import{Link,useNavigate,useSearchParams}from"react-router-dom";
import{useTeacherStore}from"../store/teacherStore";
import{detectNativeLanguage}from"../teacher/teacherLocale";
import{useLiveSession}from"../live/useLiveSession";
import{inputTranscriptionLanguageCodes}from"../live/inputTranscriptionLanguageCodes";
import{useCallSpeechMode}from"../live/useCallSpeechMode";
import{LiveControls,ResumeGate}from"../live/LiveControls";
import{FriendCallControls,FriendCallEnd,CallStatus}from"./FriendCallControls";
import{FriendVoiceMute}from"./FriendVoiceMute";
import{FriendCallCaptions}from"./FriendCallCaptions";
import{buildFriendVoiceOpening,CURRENT_FACTS,FORTUNE_HANDOFF}from"../live/friendVoiceOpening";
import{useFriendTextViewport,useFriendBodyTheme,useFriendVoiceTheme}from"./useFriendTextViewport";
import{friendVoiceStatusKey,friendVisualStateKey,isFriendCallActive}from"./friendVoiceStatusKey";
import{FriendChatHistory}from"./FriendChatHistory";
import{FriendCallMenu,FriendCallMenuTrigger}from"./FriendCallMenu";
import{FriendCallMenuPreferences}from"./FriendCallMenuPreferences";
import{useCallTranslationPreference}from"./useCallTranslationPreference";
import{GuestLiveStarter}from"../live/GuestLiveStarter";
import{FriendGuestTextFallback}from"./FriendGuestTextFallback";
import{GuestTrialFinish,usePostCallReturn}from"../live/GuestTrialExperience";
import{geminiKey}from"../lib/runtime";
import{LiveComposer,useCallComposerDock}from"../live/LiveComposer";
import{friendDock}from"../teacher/TeacherLiveTools";
import{gameRoundStarter,gameRoundContext}from"../live/gameRoundHandoff";
import{useTranslation}from"react-i18next";
import{FriendCallAvatar}from"./FriendCallAvatar";
import{getCrewFriend}from"./friendProfiles";
import{HOME_FRIEND_IDS}from"../pages/homeDeepLink.mjs";
import{useFriendDailyFortuneContext}from"./useFriendDailyFortuneContext";
import{useFriendContentTopic}from"./useFriendContentTopic";
import{nextFriendLifeOpening}from"../characters/lifeBook";
import{lifeBookLocale}from"../characters/lifeBookLocale";
import{friendDailyScene}from"./friendDailyTopics";
import "./friendDailyTopics.css";
import{friendLanguageReminder,friendLanguageTransition,type FriendChatLanguageMode}from"./friendLanguage";
import{buildFriendSystem,recordFriendChat,recordFriendVoiceExchange,friendVoiceOpeningRecall,friendMemoryEnabled,friendLiveMemoryConfig,createFriendLiveMemory}from"./friendMemory";
import{recordFriendActivity,clearLegacyFriendChats}from"../live/sessionTranscript";
import{conversationIntent,conversationOpening}from"../teacher/conversationIntent";
import{buildShortsFriendContext,type ShortPost}from"../teacher/shortsFeed";
import{shortsReplyPromptKey,isShortsHook,shortsSelectedQuestion,rememberShortsConversation}from"../teacher/shortsSocial";
import "./friends.css";
import "./friendCall.css";
import "./friendCallFocus.css";
import{useFriendPrecallStarter,topicOpening}from"./FriendPrecallStarter";
import{useFriendCanvas}from"./useFriendCanvas";

export function FriendLiveConversation({shortsPost,postUnavailable,canvasEnabled=false}:{shortsPost:ShortPost|null;postUnavailable:boolean;canvasEnabled?:boolean}){
 const [guestStarted,setGuestStarted]=useState(false),[guestAuxiliaryToken,setGuestAuxiliaryToken]=useState<string>();
 const [micTextFallback,setMicTextFallback]=useState(false);

 const [showCallOptions,setShowCallOptions]=useState(false),[leavingCall,setLeavingCall]=useState(false);
 const {enabled:translationEnabled,toggle:toggleTranslation}=useCallTranslationPreference();
 const bubbleEffectiveRef=useRef(false);
 const {t,i18n:locale}=useTranslation(["friends","voice"]);const english=locale.language==="en";
 const [params]=useSearchParams();
  useEffect(()=>{clearLegacyFriendChats()},[]);
 const textStage=useRef<HTMLElement|null>(null);
 const avatarAudio=useRef(0),navigate=useNavigate(),closingRef=useRef(false),usageSentRef=useRef(false),usageStartedRef=useRef(false);
 const friend=getCrewFriend(params.get("id"));
 const homePhoto=useFriendHomePhoto(friend.id==="zoe"&&params.get("from")==="home-photo"&&!shortsPost&&!postUnavailable&&!canvasEnabled);
 const bubbleEntry=params.get("entry")==="bubble"&&params.get("from")==="home";
 const homeFirstAction=params.get("from")==="home"&&HOME_FRIEND_IDS.includes(params.get("id")||"")&&!shortsPost&&!geminiKey();
 const directFriendStart=params.get("entry")==="bubble"&&homeFirstAction;
 const intent=shortsPost?null:conversationIntent(params.get("intent"),"friend");
 const urlHook=params.get("hook");
 const shortsHook=shortsPost&&isShortsHook(urlHook)?urlHook:null;
 const selectedQuestion=shortsPost?shortsSelectedQuestion(shortsPost,params.get("q"),
  (key,detail)=>t("home:shorts."+key,{detail})):"";
 const shortsHookText=shortsHook?t("home:shorts."+({details:"hooksDetails",feelings:"hooksFeelings",next:"hooksNext"}[shortsHook])):undefined;
 const replyPrompt=shortsPost&&params.get("entry")==="reply"?t("home:shorts."+shortsReplyPromptKey(shortsPost)):"";
 const shortsStarter=shortsPost&&!replyPrompt?(selectedQuestion||shortsHookText||t("voice:friendLive.postStarter")):undefined;
 const personalChartHash=!shortsPost&&friend.id==="zoe"&&params.get("quote")==="daily"?params.get("chart"):null;
 const validDailyHash=Boolean(personalChartHash&&/^[a-f0-9]{64}$/.test(personalChartHash));
 const dailyEntry=validDailyHash;
 const dailyHandoff=Boolean(dailyEntry&&params.get("from")==="fortune");
 const dailyKind=params.get("kind")==="bazi"||params.get("kind")==="numerology"?params.get("kind") as "bazi"|"numerology":null;
 const dailyLocale=locale.resolvedLanguage||locale.language;
 const {dailyLookup,dailyFortune,dailyLookupPending}=useFriendDailyFortuneContext({validDailyHash,personalChartHash,dailyLocale,dailyHandoff,dailyKind,language:locale.language});
 const {dailyTopic,selectedQuote,dailyTopicStarter,dailyQuoteStarter,quotePending,openingHint,contentCard,practiceEnglish,contentKey}=useFriendContentTopic(params,friend,!shortsPost,homePhoto.enteredWithPhoto,locale.language);
 const dailyFortuneStarter=dailyFortune?t("dailyFortuneStarter"):undefined;
 const fortuneContinue=dailyHandoff?t("dailyFortuneContinue"):undefined;
 const fortuneReplies=dailyHandoff?[t("dailyFortuneStarters.goodFor"),t("dailyFortuneStarters.watchOut")]:undefined;
 const fortuneSystem=dailyHandoff?(dailyLookup?.handoff||FORTUNE_HANDOFF):"";
 const shortsReturnTo=shortsPost?"/teacher/shorts?post="+encodeURIComponent(shortsPost.id):null;
 const language=useTeacherStore(s=>practiceEnglish?"英文":s.targetLanguage);
 const fromHome=params.get("from")==="home"&&!shortsPost;
 const nativeLanguage=useTeacherStore(s=>s.nativeLanguage);
 const friendNativeLanguage=dailyEntry?detectNativeLanguage(locale.language):nativeLanguage;
 const [friendChatMode,setActiveFriendChatMode]=useState<FriendChatLanguageMode>(()=>{const saved=useTeacherStore.getState().friendChatMode;return dailyEntry?"natural":((intent==="speak"||homePhoto.enteredWithPhoto||practiceEnglish)&&saved==="natural"?"bilingual":saved)});
 const [modeNote,setModeNote]=useState("");
 const pace=useTeacherStore(s=>s.friendSpeakingPace);
 const region=useTeacherStore(s=>s.friendLanguageStyle),accentStrength=useTeacherStore(s=>s.friendAccentStrength),customAccent=useTeacherStore(s=>s.friendCustomAccent);
 const sessionId=friend.id;
 const liveMemory=useMemo(()=>createFriendLiveMemory(sessionId,language),[sessionId,language]);
 const {selectedScene,scenePrompt,sceneLabel}=friendDailyScene(friend.id,params,Boolean(homePhoto.file||shortsPost||postUnavailable||intent||dailyTopic||selectedQuote||dailyEntry),lifeBookLocale(dailyLocale)==="zh-TW");
 const topicMemoryEnabled=friendMemoryEnabled()&&!selectedScene&&!dailyEntry&&!shortsPost;
 const canvas=useFriendCanvas(canvasEnabled,friendLiveMemoryConfig(liveMemory,topicMemoryEnabled),english);
 const gameStarter=gameRoundStarter(language,friend.name,params.toString());
 const starter=useFriendPrecallStarter(friend,language,!geminiKey()&&!(homePhoto.file||shortsPost||postUnavailable||intent||dailyTopic||selectedQuote||selectedScene||dailyEntry||canvasEnabled||gameStarter||params.get("from")==="fortune"));
 const [lifeOpening]=useState(()=>!starter.hint&&!shortsPost&&!intent&&!selectedScene&&!dailyTopic?nextFriendLifeOpening(friend.id):"");
 const languageDirective=useMemo(()=>friendLanguageReminder(language,friendNativeLanguage,friendChatMode)+"\n"+buildPacePrompt(pace),[language,friendNativeLanguage,friendChatMode,pace]);
 const resolveSessionContext=()=>{
  const openingRecall=friendVoiceOpeningRecall(friend.id,language);
  const system=buildFriendSystem(friend,language,friendNativeLanguage,friendChatMode)+"\n"+buildAccentPrompt(language,region,accentStrength,customAccent)+"\n"+buildPacePrompt(pace)+buildShortsFriendContext(shortsPost)
   +(replyPrompt?"\nThe friend asked the learner this app-provided question about the post: "+replyPrompt+" Respond to their answer in the context of this story.":"");
  const scopedSystem=gameRoundContext(system+(scenePrompt?"\n"+scenePrompt:""),"friend:"+friend.id);
  return {
   system:scopedSystem+canvas.policy+(dailyFortune?"\n"+dailyFortune.context:"")+(fortuneSystem?"\n"+fortuneSystem:"")+(!shortsPost?CURRENT_FACTS:"")+(homePhoto.file?"\n"+languageDirective:""),
  openingPrompt:homePhoto.file?"":languageDirective+"\n"+buildFriendVoiceOpening({name:friend.name,shortsPost:!!shortsPost,
   shortsHook,selectedQuestion,lifeOpening:starter.hint||dailyTopic||selectedScene||openingRecall.returning&&openingRecall.verifiedTopic?"":lifeOpening,conversationHint:starter.hint||fortuneContinue||gameStarter||scenePrompt||openingHint||topicOpening(dailyQuoteStarter||dailyTopicStarter)||conversationOpening(intent,"friend"),
   conversationStyle:"one easy conversational observation",creatureContext:"",...openingRecall,canvasFirstStroke:friend.id==="zoe"&&canvas.takeOpening?.(),canvasTheater:canvas.theater}),
  };
 };
 const replyHints=useSuggestedReplies({allowed:true,language,nativeLanguage,guestAuxiliary:Boolean(guestAuxiliaryToken)});
 const sp=useCallSpeechMode(!shortsPost&&!canvasEnabled&&!dailyHandoff);
 const live=useLiveSession({onOutputLevel:l=>avatarAudio.current=l,
  ...sp.transport,
  rememberPlaybackVolume:true,recoveryCaptionScope:homePhoto.enteredWithPhoto?"":JSON.stringify([friend.id,shortsPost?.id,intent,selectedScene?.friendId,language,contentKey||selectedQuote?.id]),
  pageKey:"friend-"+sessionId,promptRoleId:friend.id,promptMode:friendChatMode,promptNativeLanguage:friendNativeLanguage,title:"Koolo 朋友 · "+friend.name,
  system:"",openingPrompt:"",resolveSessionContext,languageDirective,
  voice:normalizeLiveVoice(friend.voice),language,nativeLanguage,teacherReport:false,
  inputLanguageCodes:params.get("asrHints")==="1"?inputTranscriptionLanguageCodes(language,friendNativeLanguage):undefined,
  learningFeedback:true,auxiliaryLearningFeedback:!dailyHandoff&&!canvasEnabled,persistHistory:false,sessionKind:"friend",conversationFlow:"friend",protectOpening:true,
  onMeteredContinuation:grant=>setGuestAuxiliaryToken(grant.auxiliaryToken),
  ...canvas.config,
  onInputSpeech:canvasEnabled?()=>canvas.cancel?.():undefined,
  onLocalSpeechStart:canvasEnabled?()=>canvas.cancel?.():undefined,
  onObservedExchange:()=>{
   // Activity metadata only.
   recordFriendActivity(sessionId,"voice");
   recordFriendVoiceExchange(sessionId,language);
   if(bubbleEntry)advanceHomeFriendJourney(sessionId,"reply");
  },
  onTurnComplete:(_turn,completedTurns)=>{
   canvas.completeTurn?.();
   if(_turn.hasValidOutput)replyHints.generate(completedTurns);
   if(!usageSentRef.current&&completedTurns.some(turn=>Boolean(turn.input?.trim()&&turn.output?.trim()))){
    usageSentRef.current=true;trackUsageEvent("friend_conversation");
      if(shortsPost){
      trackUsageEvent("shorts_conversation");
      rememberShortsConversation(shortsPost); // Only after a real two-sided exchange.
     }
   }
  },
  onSessionFinished:item=>{
   replyHints.reset();
   if(!item){liveMemory.reset();return;}
   if(item.durationMs>0)trackUsageEvent("friend_session_end",sessionDurationDetail(item.durationMs));
   recordFriendChat(sessionId,language,item.turns,item.durationMs);
   liveMemory.reset();
  }
 });
 useEffect(()=>{
  if(!bubbleEntry||bubbleEffectiveRef.current)return;
  if(live.turns.some(turn=>Boolean(turn.input?.trim()&&turn.output?.trim()))){
   bubbleEffectiveRef.current=true;
   trackUsageEvent("home_live_bubble_conversation");
  }
 },[bubbleEntry,live.turns]);
 const [postCall,finishPostCall]=usePostCallReturn(live,friend.name,language,shortsReturnTo||(intent==="speak"?"/learn":"/chat"),navigate);
 const endAndReturn=async(preserve=false)=>{
  if(closingRef.current)return;
  closingRef.current=true;setLeavingCall(true);
  canvas.reset?.();
  try{await live.stop(true,preserve)}finally{finishPostCall(preserve)}
 };
 useEffect(()=>{if((live.state==="listening"||live.state==="speaking")&&!usageStartedRef.current){usageStartedRef.current=true;trackUsageEvent("friend_conversation_start");if(bubbleEntry){trackUsageEvent("home_live_bubble_connected");advanceHomeFriendJourney(sessionId,"verify")}}},[live.state]);
 useEffect(()=>{if(!geminiKey()||homePhoto.enteredWithPhoto||shortsPost||dailyLookupPending||quotePending)return;const timer=window.setTimeout(()=>{void live.start()},0);return()=>window.clearTimeout(timer)},[live.start,homePhoto.enteredWithPhoto,shortsPost,dailyLookupPending,quotePending]);
 useFriendBodyTheme(false);
 const active=isFriendCallActive(live.state);
 useAuxiliaryLiveSession(active,false,guestAuxiliaryToken);
 const generateGuestHints=replyHints.generate,resetGuestHints=replyHints.reset;
 useEffect(()=>{if(guestAuxiliaryToken&&active)generateGuestHints(live.turns)},[guestAuxiliaryToken,active,live.turns,generateGuestHints]);
 useEffect(()=>{if(!active&&guestAuxiliaryToken){setGuestAuxiliaryToken(undefined);resetGuestHints()}},[active,guestAuxiliaryToken,resetGuestHints]);
 useFriendVoiceTheme(!active);
 const resetCanvas=canvas.reset;
 useEffect(()=>{
  if(live.state==="connecting"||live.state==="ending"||live.state==="error"||live.state==="ended")resetCanvas?.();
 },[live.state,resetCanvas]);
 const interruptedCaptions=live.state==="error"&&Boolean(live.captionTurns.length||live.input||live.output);
 const reopenGuestGate=()=>setGuestStarted(false);
 const needsKey=live.state==="error"&&live.errorKind==="key";
 const friendVisualState=friendVisualStateKey(live.state,live.voicePhase,needsKey);
 const friendVoiceStatus=sp.status(live,t("liveStatus.processing"))||t(friendVoiceStatusKey(live.state,live.voicePhase,needsKey,active,live.micEnabled,live.muted),{name:friend.name});
 const voiceConnected=live.micEnabled&&(live.state==="listening"||live.state==="speaking");
 const composerDock=useCallComposerDock(voiceConnected);
 const photo=usePhotoPreview(voiceConnected&&!shortsPost&&!canvasEnabled,locale.language.startsWith("zh"),setShowCallOptions,"friend",friend);
 const voiceMuteProps=voiceConnected
  ?{volume:live.volume,onVolume:live.setVolume}:null;
 useFriendTextViewport(true,textStage);
 const portraitRef=useZoePortraitTransition(friend.id);
 const changeFriendChatMode=(chosen:FriendChatLanguageMode)=>{
  if(chosen===friendChatMode)return;
  const connected=["listening","speaking"].includes(live.state);
  const pending=["requesting-mic","connecting"].includes(live.state);
  const applied=connected&&live.sendControl(friendLanguageTransition(language,friendNativeLanguage,chosen));
  useTeacherStore.getState().setFriendChatMode(chosen);
  if(applied||(!connected&&!pending))setActiveFriendChatMode(chosen);
  setModeNote(applied?t("chatModeChanged"):t("chatModeSavedNext"));
 };
 const homeStarters=useHomeFriendStarters(fromHome&&voiceConnected&&live.turns.length===0,friend.id,language);
 const voiceStart=!active&&(dailyLookupPending||quotePending)?<p role="status">{t("friendLive.preparingPost")}</p>:<>
  {shortsPost&&geminiKey()&&live.state==="idle"?<p className="friend-shorts-start-hint" role="status">{t("home:shorts.startVoiceHint",{name:friend.name})}</p>:null}
  <ResumeGate live={live}>{!geminiKey()&&!guestStarted?<GuestLiveStarter role="friend" friendName={friend.name} onTextFallback={()=>setMicTextFallback(true)} autoStart={directFriendStart?()=>true:undefined} allowPaid learningFeedback precall teacherAuxiliary friendMemory={topicMemoryEnabled} focusStartOnVerified={homeFirstAction} startLabel={homePhoto.file?t("homePhoto:photoEntry.start"):undefined} onGrant={async grant=>{setGuestStarted(true);resetGuestHints();setGuestAuxiliaryToken(grant.auxiliaryToken);await live.start(grant)}}/>
   :guestStarted&&(live.state==="ended"||live.state==="error")?<GuestTrialFinish expired={live.guestExpired} failed={live.state==="error"} onRetry={reopenGuestGate} metered={live.guestMetered} paid={live.paidVoice} name={friend.name} turns={live.captionTurns} lang={language}/>
   :<div className={shortsPost&&live.state==="idle"?"friend-shorts-controls is-ready":"friend-shorts-controls"}>{active?<FriendCallControls live={live} onEnd={endAndReturn} keyboard={friendDock(live,friend,composerDock,sp.available&&!homePhoto.file)} dock={composerDock} manualSpeaking={sp.manual} speechMode={sp.switcher(live)} statusLabel={friendVoiceStatus} header interruptLabel={t("friendLive.interrupt")} showVoiceBalance/>:<LiveControls live={live} onEnd={endAndReturn} prominentInterrupt interruptLabel={t("friendLive.interrupt")}/>}</div>}</ResumeGate>
 </>;
 if(micTextFallback)return <main className="session-shell friend-live-page"><div className="desktop-live-workspace friend-desktop-workspace"><section ref={textStage} className="live-stage friend-live-stage friend-text-stage" aria-label={t("friendLive.stageAria",{name:friend.name})}><FriendGuestTextFallback id={friend.id} name={friend.name} language={language} nativeLanguage={friendNativeLanguage} mode={friendChatMode} onBack={()=>setMicTextFallback(false)}/></section></div></main>;
 if(postCall)return postCall;
 if(leavingCall)return <main className="session-shell"><p role="status">{t("compact.finishing")}</p></main>;
 return <>
  <header className="app-header"><div className="shell inner">
   <div className="app-brand"><Link className="back-btn" to={shortsReturnTo||(intent==="speak"?"/learn":"/chat")} onClick={e=>{e.preventDefault();void endAndReturn(true)}} aria-label={t("friendLive.backAria")}><Arrow direction="left" className="crew-arrow--plain"/></Link>
    <div className="app-title"><strong>{friend.name}</strong><small>{t("friendLive.brand",{language:t("languages."+language,{defaultValue:language})})}</small></div>
   </div>
   <div className="friend-call-header-actions">{!active&&<CallStatus live={live} state={friendVisualState} label={friendVoiceStatus}/>}{shortsPost&&voiceMuteProps&&<FriendVoiceMute {...voiceMuteProps} compact/>}<FriendCallMenuTrigger active={true} open={showCallOptions} label={t("callCaptions.more")} onToggle={()=>setShowCallOptions(v=>!v)}/>{active&&<FriendCallEnd live={live} onEnd={endAndReturn}/>}</div>
  </div></header>
  <main className="session-shell friend-live-page">
   <div className="desktop-live-workspace friend-desktop-workspace"><section ref={textStage} className={"live-stage friend-live-stage"+(active||interruptedCaptions?" friend-phone-stage":" friend-precall-stage")+(active&&shortsPost?" friend-shorts-voice-compact":"")} data-state={live.state} aria-label={t("friendLive.stageAria",{name:friend.name})}>
    <div className="live-identity">
     <div className="friend-voice-avatar-anchor">
      <FriendCallAvatar ref={portraitRef} friend={friend} active={active} state={live.state} visualState={friendVisualState} connected={voiceConnected} muted={voiceConnected&&live.volume===0} audio={avatarAudio}/>
      {voiceMuteProps&&<FriendVoiceMute {...voiceMuteProps}/>}
     </div>
     <h1>{friend.name}</h1><ConversationSummary role="friend" language={language} mode={friendChatMode} pace={pace} onOpen={()=>setShowCallOptions(true)}/><p>{english?friend.bioEn:friend.bioZh}</p><p className="friend-live-role-promise">{t("liveRolePromise")}</p>
    </div>
    {homePhoto.file&&<FriendHomePhoto photo={homePhoto} live={live} language={language}/>}
    {!active&&!live.resumePending&&!guestStarted&&(contentCard||starter.card)}
    {sceneLabel&&!active?<p className="crew-friend-daily-preview">{sceneLabel}</p>:null}
    {homeFirstAction?<div className="friend-shorts-first-action" aria-label={t("friendLive.stageAria",{name:friend.name})}>{voiceStart}</div>:null}
    {shortsPost?<section className="friend-live-post" aria-label="Koolo Shorts">
      <img src={shortsPost.image} alt={shortsPost.imageAlt} loading="lazy" decoding="async"/>
      <div><small>{t("friendLive.postOrigin")}<span className="friend-live-post-date"> · {shortsPost.publishedAt.slice(0,10)}</span></small>
       <p lang={shortsPost.language}>{shortsPost.caption}</p>
       {replyPrompt?<p>{replyPrompt}</p>:null}
       {selectedQuestion?<small className="friend-live-post-hook">{t("friendLive.hookPrefix")}{selectedQuestion}</small>
        :shortsHook?<small className="friend-live-post-hook">{t("friendLive.hookPrefix")}{shortsHookText}</small>:null}</div>
     </section>:null}
    {postUnavailable?<p className="friend-live-post-unavailable" role="status">{t("friendLive.postUnavailable")}</p>:null}
    {shortsPost?<div className="friend-shorts-first-action" aria-label={t("friendLive.stageAria",{name:friend.name})}>{voiceStart}</div>:null}
    <FriendCallMenu inCall={true} open={showCallOptions} onClose={()=>setShowCallOptions(false)} title={t("callCaptions.more")} closeLabel={t("callCaptions.closeMenu")}><div className="friend-call-settings">
    {photo.button}
    <LanguageModePicker role="friend" mode={friendChatMode} labels={{natural:t("chatModeNatural"),bilingual:t("chatModeBilingual"),immersion:t("chatModeImmersion")}} onChange={changeFriendChatMode} disabled={liveSettingLocked(live)} note={modeNote}/>
    <LivePacePicker role="friend" live={live}/>
    <FriendCallMenuPreferences hintsEnabled={replyHints.enabled} hintsLocked={replyHintsLocked(live.state)} onHintsToggle={replyHints.toggle} translationEnabled={translationEnabled} onTranslationToggle={toggleTranslation}/>
    </div>
    <div className="live-presets">
     {active?<><button type="button" onClick={()=>live.sendText(languageDirective+"\nChange to a natural everyday topic and ask one brief question. Do not greet again.")}>{t("friendLive.changeTopic")}</button>{!guestStarted&&<LiveSearchAction live={live} english={english} label={english?"What's new lately?":"聊聊最近發生的事"}
    query="Find one recent, lighthearted, verifiable news or culture story with a publication date and credible source."
    instruction={"As "+friend.name+", discuss this verified story naturally, in our selected language. No tutoring, no generic greeting, no role change. "+languageDirective}/>}
      <button type="button" onClick={()=>live.sendText(languageDirective+"\nSpeak a little more slowly, then continue the same topic.")}>{t("friendLive.slower")}</button>
</>:<Link className="live-mode-shortcut" to="/chat">{t("friendLive.otherFriends")}</Link>}
    </div>
    {live.captionTurns.length?<FriendChatHistory turns={live.captionTurns} friendName={friend.name} youLabel={t("friendLive.youLabel")} summary={t("friendLive.historySummary")}/>:null}
    </FriendCallMenu>
    {!composerDock.expanded&&photo.portrait}
    {!shortsPost&&!homeFirstAction&&(!homePhoto.file||homePhoto.confirmed)?voiceStart:null}
    {live.state==="listening"&&(live.voicePhase==="no-transcript"||live.voicePhase==="no-reply")?
     <div className="live-recovery" role="status">
      <span>{live.voicePhase==="no-transcript"?t("friendLive.noTranscript"):t("friendLive.noReply")}</span>
      {live.voicePhase==="no-reply"&&!guestStarted?<button type="button" className="live-btn" onClick={()=>void live.stop(true).then(()=>live.start(undefined,false,true))}>{t("controls.reconnect")}</button>:null}
     </div>:null}
    {active&&canvas.view?.(prompt=>live.sendText(languageDirective+prompt,false),voiceConnected&&live.state==="listening"&&!live.openingProtected,live.sendPreparedImage,voiceConnected&&live.state==="listening"&&!live.openingProtected&&live.voicePhase==="idle"&&!live.hasPendingPlayback()&&!live.visionSending&&!live.pendingImage&&!live.captionMedia.recognizingPending,composerDock.prefill)}
    <GroundingSources sources={live.searchSources} searchSuggestions={live.searchSuggestions} english={english}/>
    {active||interruptedCaptions?<FriendCallCaptions name={friend.name} guestAuxiliary={Boolean(guestAuxiliaryToken)} turns={live.captionTurns} {...live.captionMedia} recognitionInterrupted={live.state==="error"} learningFeedback={live.learningFeedback} input={live.input} output={live.output}
     learningLanguage={language} nativeLanguage={friendNativeLanguage} translationEnabled={translationEnabled}
     speaking={live.state==="speaking"} completedAssists={replyHints.assists} suggestionsEnabled={replyHints.enabled}/>:null}
    {(active||interruptedCaptions)&&<LiveComposer live={live}
     {...composerDock.composerProps} blocked={dailyLookupPending||sp.blocked(live)} postPending={dailyLookupPending}
     starters={[gameStarter,shortsStarter,fortuneContinue,dailyFortuneStarter,dailyQuoteStarter,dailyTopicStarter,...(fortuneReplies||[]),...homeStarters].filter((v):v is string=>Boolean(v))}/>}
    <p className="friend-live-footnote">{t("friendLive.footnote")}</p>
   </section>{active&&live.micEnabled&&<DesktopLivePanel kind="friend" label={friend.name} language={language} turns={live.captionTurns} input={live.input} output={live.output} state={live.state}/>}</div>
  </main>
 </>;
}
