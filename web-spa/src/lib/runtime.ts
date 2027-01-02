import {currentBuild} from "../runtime/buildUpdates";
import type {PlaybackRoute} from "../live/createElementPlayback";
import type {ReadingOpeningPolicy} from "../live/readingOpeningPolicy";
export type LiveTurn={id?:string;input?:string;output?:string};
export type LiveCaptionSnapshot={source:string;translation:string;pending:boolean};
export type LiveToolDiagnostic={event:"setup-ack";model:string;tools:string[]}|{event:"tool-received";model:string;name:string};
export type LiveReadingDebugEvent=
 |{kind:"session-start"}
 |{kind:"capture";ms:number}
 |{kind:"sent";ms:number;voiced:boolean;pcm:string}
 |{kind:"local-pause"|"interrupted"}
 |{kind:"server-turn";input:string;output:string;hadAudio:boolean;interrupted:boolean}
 |{kind:"setup";model:string;tools:string[];silenceMs:number|null}
 |{kind:"tool";name:string;args?:unknown;ok:boolean;displayed:boolean;error?:string}
 |{kind:"state";state:string};
export type LiveSessionOptions={
 onReadingDebug?:(event:LiveReadingDebugEvent)=>void;
 remoteMic?:import("../tv/remoteMic").RemoteMicSource;
 createPlaybackRoute?:(context:AudioContext,onLost:()=>void)=>PlaybackRoute;
 separateCaptureContext?:boolean;
 guestAccessToken?:string; // one-use, memory-only v1beta credential
 compactContext?:boolean; // Eligible main session or isolated admin A/B only.
 onContextUsage?:(usage:{counts:Partial<Record<"prompt"|"reply"|"total"|"cached"|"thoughts"|"tools",number>>;turnComplete:boolean})=>void;
 interpreterSwitchable?:boolean; // standalone interpreter can change model on the existing audio graph
 translationTargetLanguage?:string; // dedicated continuous audio translation, no conversation turns required
 rollingCaptionAudio?:boolean;
 onRollingCaption?:(snapshot:LiveCaptionSnapshot)=>void;
 transcriptionOnly?:boolean; // dedicated Live speech-to-text transport; microphone remains active
 translationCaptionsOnly?:boolean; // retain microphone and transcription, discard generated PCM
 teacherCaptionLanguages?:readonly string[];
 inputLanguageCodes?:readonly string[]; // experimental Gemini-native input transcription hints
 textOnly?:boolean; // Gemini Live text input with transcribed output, no microphone or playback
 playbackSuppressed?:boolean; // Local PCM suppression; keep the metered audio/transcription transport
 auxiliaryToolMode?:boolean; // Live 4 text-only helper: MINIMAL thinking and silent tool acknowledgements
 allowMicUpgrade?:boolean; // Friend text-first Live: capture mic later on the same socket
 trackTextTurns?:boolean; // Include keyboard input in the same voice transcript
 includeVoiceInputEvidence?:boolean; // Opt-in local completion metadata; no wire changes
 system:string;openingPrompt:string;voice:string;volume:number;models?:string[];manualInterruptOnly?:boolean;autoSilenceDurationMs?:number;
 protectOpening?:boolean;openingRequiresQuote?:boolean;requireOpeningAudio?:boolean;fastReadingOpening?:boolean;
 // Optional product policy: classic/standalone Session keeps its existing defaults.
 readingOpeningPolicy?:ReadingOpeningPolicy;
 onOpeningProgress?:(phase:"idle"|"article-waiting"|"voice-preparing"|"slow"|"article-slow"|"audio-timeout"|"article-timeout"|"spoken"|"skipped"|"retrying")=>void;
 onOpeningProtectionChange?:(protectedOpening:boolean)=>void;onPassageRequestChange?:(state:"pending"|"ready"|"failed")=>void;
 drainAtCutoff?:()=>boolean;
 continuationKind?:"time"|"network";
 maxLiveAttempts?:number;maxResumeAttempts?:number;connectTimeoutMs?:number;replyTimeoutMs?:number;
 conversationReconnectDirective?:()=>string;
 manualReading?:boolean;manualSpeaking?:boolean;automaticSpeaking?:boolean;onReadingPhase?:(phase:"ready"|"reading"|"reviewing")=>void;onVoiceActivityEnd?:()=>void;retryUnheardSpeech?:boolean;canRetrySpeech?:()=>boolean;
 turnTiming?:{silenceDurationMs:number;endOfSpeechSensitivity:"END_SENSITIVITY_LOW"|"END_SENSITIVITY_HIGH"};
 tools?:Array<{functionDeclarations:Array<Record<string,unknown>>}|{googleSearch:Record<string,never>}>;
  onGrounding?:(metadata:unknown)=>void;
  onSearchUnavailable?:()=>void;
 onToolCall?:(call:{id?:string;name:string;args?:unknown})=>Record<string,unknown>;
 onToolsUnavailable?:()=>void;
 onToolDiagnostics?:(event:LiveToolDiagnostic)=>void;
 onPromptSetup?:(setup:{model:string;voice:string;system:string;opening:string;tools:string[]})=>void;
 onStatus?:(value:string)=>void;onState?:(value:string,reason?:string)=>void;onSpeaking?:(value:boolean)=>void;
 turnWatchdog?:boolean;onTurnWatchdog?:(phase:"checking"|"no-transcript"|"no-reply")=>void;
 onListeningPhase?:(phase:"speaking"|"waiting")=>void;onLocalUtteranceEnd?:()=>void;
 onMicHealth?:(status:{captureMode:string;trackState:string;muted:boolean;rms:number;dbfs:number;lastFrameAt:number;lastVoiceAt:number;setupBufferedMs:number})=>void;
 getOutputTempo?:()=>number; // playback only, sampled at each reply
 onOutputLevel?:(level:number)=>void; // optional output-only PCM envelope
 onMicMuted?:(muted:boolean)=>void;onInputTranscript?:(text:string)=>void;onOutputTranscript?:(text:string)=>void;
 onVoiceExchange?:()=>void;onTranscriptTurn?:(turn:LiveTurn,turns:LiveTurn[])=>void;onTurnComplete?:(turn:{hasValidOutput:boolean;hadAudio:boolean;hadVoiceInput?:boolean;input:string;output:string;model:string})=>void;
 onGenerationComplete?:(output:string)=>void;
 recoverMemberTransport?:boolean;
 onError?:(error:Error)=>void;onTerminal?:(info:{status:string;state:string;error:Error|null;reason?:"transport-lost"})=>void;onRecovered?:(event:{model:string;resumed:boolean;refreshed?:boolean;automatic?:boolean})=>void;
 onResumed?:(event:{model:string;resumeCount:number})=>void;onResumptionHandle?:(handle:string)=>void;
 onVolumeChange?:(percent:number)=>void;onVisionSent?:(event:{seq:number;mimeType:string;bytes:number;ts:string;staged?:boolean})=>void;
};
/** Observable engine state; mode-specific methods exist in every session.
 * Unsupported operations return false or reject, rather than being absent. */
export interface LiveSession{
 ready:boolean;
 running:boolean;
 model:string;
 micMuted:boolean;
 textOnly:boolean;
 start():Promise<LiveSession>;
 stop(options?:LiveStopOptions):Promise<void>;
 setVolume(value:number):number;
 setPlaybackSuppressed(suppressed:boolean):void;
 observeInputLevel(listener:(level:number)=>void):(()=>void)|undefined;
 observeOutputLevel(listener:(level:number)=>void):(()=>void)|undefined;
 switchInterpreter(config:{system:string;voice:string|Promise<string>;translationTargetLanguage?:string}):Promise<boolean>;
 setAutomaticSpeaking(automatic:boolean):boolean;
 refreshConnection(automatic?:boolean):boolean;
 beginReading():boolean;
 finishReading():boolean;
 toggleMic():boolean;
 setMicMuted(muted:boolean):boolean;
 enableMicrophone():Promise<void>;
 interrupt():boolean;
 retryVoiceTurn():boolean;
 sendText(text:string,trackAsLearnerInput?:boolean):boolean;
 sendControl(instruction:string):boolean;
 retryOpeningArticle():boolean;
 retryFastReadingOpening():boolean;
 skipFastReadingOpening():boolean;
 requestNextPassage():boolean;
 // Raw image/frame inputs are checked by the engine before sending.
 sendImage(image:unknown,options?:{prompt?:string;statusText?:string;stage?:boolean;voiceOnly?:boolean;clear?:boolean;usePending?:boolean;learnerText?:string}):boolean;
 sendVideoFrame(frame:unknown):boolean;
 getDurationMs():number;
 getTranscript():LiveTurn[];
 getMicHealth():LiveMicHealth;
 getHealthSnapshot():LiveHealthSnapshot;
 hasPendingPlayback():boolean;
 getPlaybackRemainingMs():number;
 waitForPlaybackDrain(maxMs?:number):Promise<void>;
}
export type LiveStopOptions={reason?:string;silentStatus?:boolean;emitState?:boolean;emitTerminal?:boolean};
export interface LiveMicHealth{
 captureMode:string;
 trackState:string;
 muted:boolean;
 rms:number;
 dbfs:number;
 lastFrameAt:number;
 lastVoiceAt:number;
 setupBufferedMs:number;
}
export interface LiveHealthSnapshot{
 socketState:number|null;
 audioContextState:string|null;
 outputContextState:string|null;
 playbackGraph:"element"|"direct"|"separate"|null;
 pendingMediaReleases:number;
 mediaReleaseAgoMs:number|null;
 micTrackState:string|null;
 bufferedBytes:number;
 lastAudioSentAgoMs:number|null;
 lastServerEventAgoMs:number|null;
 lastTranscriptAgoMs:number|null;
 lastModelOutputAgoMs:number|null;
 openingDecision:string;
 firstAudioPlayback:string;
 inputWorkletReady:boolean;
 outputWorkletReady:boolean;
 outputTempo:number;
 micMuted:boolean;
 resumeAttempts:number;
 pendingReplyAgoMs:number|null;
 lastAudioStreamEndAgoMs:number|null;
 online:boolean|null;
}
export interface CrewLiveExports{
 hasVoiceLog():boolean;
 getVoiceLog():string;
 logVoiceHandoff(stage:string,elapsed:number):void;
 Session:new(options:LiveSessionOptions)=>LiveSession;
 models:string[];
 sanitizeDetail(value:unknown):string;
 bytesToBase64(bytes:Uint8Array):string;
}
export interface PreparedLiveImage{
 data:string;
 mimeType:"image/jpeg";
 preview:string;
 width:number;
 height:number;
 bytes:number;
 name:string;
}
export interface CrewLiveUIExports{
 prepareImage(file:Blob,options?:{maxSide?:number;quality?:number}):Promise<PreparedLiveImage>;
}
export type CrewAICallOptions={preferLive?:boolean;temperature?:number;maxOutputTokens?:number;timeoutMs?:number;textBudgetMs?:number;requireComplete?:boolean;thinking?:string;strictModels?:boolean;models?:string[];system?:string;json?:boolean};
export interface CrewAIExports{
 call(prompt:string,opt?:CrewAICallOptions):Promise<string>;
 lastModel():string;
 key():string;
 saveKey(value:string,remember:boolean):void;
 clearKey():void;
 refreshStatus():void;
 requireKey():boolean;
 test():Promise<{ok:boolean;model:string}>;
 toast(message:string):void;
 busy(button:HTMLButtonElement|null,on:boolean,label?:string):void;
 nav(active:string):void;
 // Persisted JSON may be malformed; callers must validate before using it.
 historyGet(name:string):unknown;
 historyAdd(name:string,item:Record<string,unknown>):unknown[];
 esc(value:unknown):string;
}
type StoryBook={id:string;title?:string;summary?:string;idea?:string;coverIndex?:number;images?:any[];pages?:any[];currentPage?:number;updatedAt?:string};
declare global{interface Window{
 CrewAI?:CrewAIExports;CrewLive?:CrewLiveExports;CrewLiveUI?:CrewLiveUIExports;CrewTeacherReport?:any;
 CrewDB?:any;CrewGeminiVision?:any;CrewTextbookStore?:any;CrewTextbookLesson?:any;
 CrewStoryStore?:{save(book:StoryBook):Promise<StoryBook>;savePage(id:string,page:number):Promise<void>;get(id:string):Promise<StoryBook|null>;list():Promise<StoryBook[]>;remove(id:string):Promise<void>;last():Promise<StoryBook|null>};
 CrewStoryGenerator?:any;CrewBookAnalyzer?:any;CrewFortuneProfile?:any;CrewFortuneBaZi?:any;CrewFortuneTarot?:any;CrewFortuneVedic?:any;CrewFortuneVedicEnrich?:any;
 Astronomy?:any;Lunar?:any;
}}
const loaded=new Map<string,Promise<void>>();
function runtimeScriptUrl(src:string){
 // Only the known same-origin legacy runtime files have isolated TV copies.
 // Use the same build ID for every unversioned core runtime URL, including
 // preloads, direct loads and the isolated TV copies. Leave other URLs alone.
 if(/^\/(?:crew|crew-live|crew-live-ui)\.js$/.test(src))src+="?v="+encodeURIComponent(currentBuild.buildId||"dev");
 if(typeof window!=="undefined"&&/^\/tv\/app(?:\/|$)/.test(window.location.pathname)&&
  /^\/(?:crew|crew-live|crew-live-ui)\.js(?:\?|$)/.test(src))return "/tv/app"+src;
 return src;
}
const liveScriptPath=()=>"/crew-live.js?v="+encodeURIComponent(currentBuild.buildId||"dev");
const preloadedLiveScripts=new Set<string>();
/** Fetch only. No script execution, microphone, token request or socket. */
export function preloadLiveResources(){
 if(typeof document==="undefined")return;
 for(const path of ["/crew.js",liveScriptPath(),"/crew-live-ui.js"]){
  const src=runtimeScriptUrl(path);
  if(loaded.has(src)||preloadedLiveScripts.has(src))continue;
  const link=document.createElement("link");
  link.rel="preload";link.as="script";link.href=src;
  link.setAttribute("fetchpriority","low");
  link.onerror=()=>{preloadedLiveScripts.delete(src);link.remove()};
  preloadedLiveScripts.add(src);
  document.head.appendChild(link);
 }
}
export function loadScript(src:string){
 src=runtimeScriptUrl(src);
 if(loaded.has(src))return loaded.get(src)!;
 const p=new Promise<void>((resolve,reject)=>{
  const s=document.createElement("script");s.src=src;s.async=false;
  // A hung PWA/service-worker request must not poison the shared promise cache.
  const finish=(error?:Error)=>{
   clearTimeout(timer);s.onload=null;s.onerror=null;
   if(error){s.remove();reject(error)}else resolve();
  };
  const timer=setTimeout(()=>finish(new Error("Script load timeout: "+src)),15_000);
  s.onload=()=>finish();s.onerror=()=>finish(new Error("無法載入 "+src));
  try{document.head.appendChild(s)}catch(error){finish(error instanceof Error?error:new Error("Script load failed"))}
 });
 loaded.set(src,p);
 // A failed warm-up should not poison every future retry in this tab.
 void p.catch(()=>{if(loaded.get(src)===p)loaded.delete(src)});
 return p;
}
/** Validate the legacy global contract after loading rather than reporting a false success. */
async function requireLegacyGlobal<T>(name:string,load:()=>Promise<void>,read:()=>T|undefined):Promise<T>{
 const current=read();if(current)return current;
 await load();
 const result=read();
 if(!result)throw new Error("Legacy runtime did not initialize: "+name);
 return result;
}
export async function ensureCore(){await requireLegacyGlobal("CrewAI",()=>loadScript("/crew.js"),()=>window.CrewAI)}
export async function ensureLive(){
 preloadLiveResources();
 // Enqueue all missing scripts synchronously, in dependency order. Dynamic
 // classic scripts with async=false fetch concurrently but execute in order.
 // Each promise still validates its own global before the caller may start.
 await Promise.all([
  ensureCore(),
  requireLegacyGlobal("CrewLive",()=>loadScript(liveScriptPath()),()=>window.CrewLive),
  requireLegacyGlobal("CrewLiveUI",()=>loadScript("/crew-live-ui.js"),()=>window.CrewLiveUI)
 ]);
}
export async function ensureVision(){await ensureLive();if(!window.CrewDB)await loadScript("/features/shared/db.js");if(!window.CrewGeminiVision)await loadScript("/features/shared/gemini-vision.js")}
export async function ensureTeacherServices(){await ensureVision();if(!window.CrewTextbookStore)await loadScript("/features/teacher/textbook/store.js");if(!window.CrewTextbookLesson)await loadScript("/features/teacher/textbook/lesson.js");if(!window.CrewTeacherReport)await loadScript("/features/teacher/reports/session-report.js")}
export async function ensureStoryServices(){await ensureVision();if(!window.CrewStoryStore)await loadScript("/features/story/shelf/store.js");if(!window.CrewStoryGenerator)await loadScript("/features/story/create/generator.js");if(!window.CrewBookAnalyzer)await loadScript("/features/story/physical/analyzer.js")}
export async function ensureFortuneServices(){
 await ensureCore();
 if(!window.CrewFortuneProfile)await loadScript("/features/fortune/shared/profile.js");
 if(!window.Lunar)await loadScript("https://cdn.jsdelivr.net/npm/lunar-javascript@1.7.7/lunar.min.js");
 if(!window.Astronomy)await loadScript("https://cdn.jsdelivr.net/npm/astronomy-engine@2.1.19/astronomy.browser.min.js");
 if(!window.CrewFortuneBaZi)await loadScript("/features/fortune/bazi/calculator.js");
 if(!window.CrewFortuneTarot)await loadScript("/features/fortune/tarot/calculator.js");
 if(!window.CrewFortuneVedic)await loadScript("/features/fortune/vedic/calculator.js");
 if(!window.CrewFortuneVedicEnrich)await loadScript("/features/fortune/vedic/enrich.js");
}
export const GEMINI_KEY_CHANGED_EVENT="crew:gemini-key-changed";
export function emitGeminiKeyChanged(){if(typeof window!=="undefined")window.dispatchEvent(new Event(GEMINI_KEY_CHANGED_EVENT))}
export function geminiKey(){return(localStorage.getItem("crew_gemini_api_key")||sessionStorage.getItem("crew_gemini_api_key_session")||"").trim()}
export function geminiVerified(){return Boolean(geminiKey())&&localStorage.getItem("crew_gemini_key_verified")==="1"}
export function setGeminiVerified(value:boolean){if(value)localStorage.setItem("crew_gemini_key_verified","1");else localStorage.removeItem("crew_gemini_key_verified")}
export function saveGeminiKey(value:string,remember:boolean){setGeminiVerified(false);localStorage.removeItem("crew_gemini_api_key");sessionStorage.removeItem("crew_gemini_api_key_session");(remember?localStorage:sessionStorage).setItem(remember?"crew_gemini_api_key":"crew_gemini_api_key_session",value.trim());emitGeminiKeyChanged()}
export function clearGeminiKey(){setGeminiVerified(false);localStorage.removeItem("crew_gemini_api_key");sessionStorage.removeItem("crew_gemini_api_key_session");emitGeminiKeyChanged()}
export function history(name:string){try{return JSON.parse(localStorage.getItem("crew_history_"+name)||"[]")}catch{return[]}}
export function addHistory(name:string,item:any){const id=item.id||Date.now(),list=history(name).filter((x:any)=>String(x?.id)!==String(id));list.unshift({...item,id,ts:item.ts||new Date().toISOString()});try{localStorage.setItem("crew_history_"+name,JSON.stringify(list.slice(0,30)))}catch{/* Storage is best effort. */}return list}
export function lastLive(name:string){try{return JSON.parse(localStorage.getItem("crew_live_last_"+name)||"null")}catch{return null}}
export function saveLive(name:string,item:any){try{localStorage.setItem("crew_live_last_"+name,JSON.stringify(item))}catch{/* Storage is best effort. */}addHistory(name,item)}
export function vocabularyLevel(){const s=Number(localStorage.getItem("crew_vocab_score")||50);return s<=20?"Pre-A1":s<=40?"A1":s<=60?"A2":s<=80?"B1":"B2+"}
