import type {createReadingProgress,readingSession} from "../teacher/readingCompanion";
import type {LearningFeedback} from "./learningFeedback.mjs";
import type {NativeLanguage} from "../teacher/teacherLocale";
import type {LiveSessionOptions,LiveTurn,LiveCaptionSnapshot} from "../lib/runtime";
import type {ConversationFlowKind} from "./conversationFlow";
import type {GuestTrialGrant,GuestTeacherVisualMode} from "../lib/guestTrial";

export type LiveState="idle"|"requesting-mic"|"connecting"|"listening"|"speaking"|"ending"|"reporting"|"ended"|"error";
export type FriendVoicePhase="idle"|"hearing"|"pause"|"processing"|"recovering"|"no-transcript"|"no-reply";
export type LiveErrorKind="key"|"mic"|"network"|"generic"|null;
export type LiveImage={preview:string;name?:string;width?:number;height?:number;voiceOnly?:true};
export type VisibleCaption=LiveTurn&{photo?:string};
export type LiveAttempt={active:boolean;reading?:ReturnType<typeof createReadingProgress>;assessmentMemberId?:string|null;captionScope?:string;captionOffset:number;failed?:boolean;topicMemoryAllowed?:boolean;topicMemoryComplete?:LiveSessionConfig["onGuestMemoryTurn"]};
export type VoiceContinuation={answer?:"resume-answer"|"resume-partial";turns:LiveTurn[];durationMs:number;muted:boolean;context:string;networkRetry?:true;networkDeadline?:number;freeRollover?:true};

export const resumeReply=(answer:NonNullable<VoiceContinuation["answer"]>)=>answer==="resume-partial"
 ?"Continue the unfinished spoken answer from the last quoted exchange. Say only the remaining part in the same role and language. Do not greet, recap, repeat, or run tools."
 :"Answer the last unanswered learner utterance in the quoted dialogue now. Keep the same role and language. Do not greet, restart, or run tools.";

export type LiveSessionConfig={
 reading?:ReturnType<typeof readingSession>;
 createPlaybackRoute?:LiveSessionOptions["createPlaybackRoute"];
 localTeacherTempo?:boolean;
 separateCaptureContext?:boolean;
 rememberPlaybackVolume?:boolean;
 recoveryCaptionScope?:string;
 reconnectMemberFreeVoice?:string;
 freeContext?:boolean; // Ordinary teacher conversation only; the actual grant determines eligibility.
 checkpointEpoch?:()=>string|null;
 inputLanguageCodes?:LiveSessionOptions["inputLanguageCodes"];
 pageKey:string;title:string;system:string;openingPrompt:string;voice:string;
 customVoiceId?:string; // Explicit local custom character selection; Live 4 only.
 resolveSessionContext?:()=>{system:string;openingPrompt:string};
 promptRoleId?:string;promptMode?:string;promptNativeLanguage?:string;
 // Standalone interpreter: reuse character timbre without adopting a Friend identity.
 interpreterVoiceRoleId?:string;
 translationTargetLanguage?:string;
 rollingCaptionAudio?:boolean;
 onRollingCaption?:(snapshot:LiveCaptionSnapshot)=>void;
 transcriptionOnly?:boolean;
 translationCaptionsOnly?:boolean;
 onSessionStart?:()=>void;
 onSpokenExchange?:(index:number,input:string)=>void;
 newCallPracticeContext?:()=>string;
 onMeteredContinuation?:(grant:GuestTrialGrant)=>void;
 protectOpening?:boolean;openingRequiresQuote?:boolean;manualReading?:boolean;manualSpeaking?:boolean;automaticSpeaking?:boolean;
 readingOpeningPolicy?:LiveSessionOptions["readingOpeningPolicy"];
 language?:string;nativeLanguage?:NativeLanguage;teacherReport?:boolean;courseTeaching?:boolean;roleplay?:boolean;trackSpeakingLevel?:boolean;missions?:string[];languageDirective?:string;languageDriftGuard?:(text:string)=>boolean;
 onTurnComplete?:(turn:{hasValidOutput?:boolean;output?:string;input?:string},completedTurns:LiveTurn[])=>void;
 onVisualTurnComplete?:(turn:{hasValidOutput?:boolean;hadVoiceInput?:boolean;output?:string;input?:string},captionIndex:number|null)=>void;
 onInputSpeech?:()=>void;
 onLocalSpeechStart?:()=>void;
 onLearnerTranscript?:(text:string)=>void;
 onConfirmedTranscript?:(turn:LiveTurn)=>void; // optional board observer, read-only; no transport changes
 // Opt-in observer for a completed two-sided exchange, including guest trials.
 onObservedExchange?:(turn:LiveTurn,memberId?:string|null,feedback?:LearningFeedback["type"])=>void;
 // Local assessment only: include interviewer-only opening and all completed turns.
 onAssessmentTranscript?:(turns:LiveTurn[])=>void;
 // Explicit, local-only Friend memory observer; not the general guest page callbacks.
 learningFeedback?:boolean;
 auxiliaryLearningFeedback?:boolean;
 teacherVisual?:{mode:GuestTeacherVisualMode;policy:string;fallbackPolicy:string;voiceInputEvidence?:boolean};
 guestFriendMemory?:boolean;
 guestMemoryTools?:Array<{functionDeclarations:Array<Record<string,unknown>>}>;
 topicMemoryContext?:()=>string;
 onMemorySessionStart?:()=>void;
 onGuestMemoryTurn?:(turns:LiveTurn[])=>void;
 tools?:Array<{functionDeclarations:Array<Record<string,unknown>>}|{googleSearch:Record<string,never>}>;
 onToolCall?:(call:{id?:string;name:string;args?:unknown})=>Record<string,unknown>;
 onToolsUnavailable?:()=>void;
 onToolDiagnostics?:LiveSessionOptions["onToolDiagnostics"];
 onReadingDebug?:LiveSessionOptions["onReadingDebug"];
 onRecovered?:()=>void;
 onOutputLevel?:(level:number)=>void;
 persistHistory?:boolean;sessionKind?:"teacher"|"friend"|"timeline";conversationFlow?:ConversationFlowKind;onSessionFinished?:(item:{turns:LiveTurn[];durationMs:number}|null)=>void;
};

// Friend and teacher calls share one device-local playback preference.
export const CALL_VOLUME_KEY="koolo_live_call_volume_v1";
export const DEFAULT_CALL_VOLUME=40;
export function readCallVolume(){
 try{
  const raw=window.localStorage.getItem(CALL_VOLUME_KEY);
  if(raw===null||raw.trim()==="")return DEFAULT_CALL_VOLUME;
  const value=Number(raw);
  return Number.isFinite(value)&&value>=0&&value<=100?value:DEFAULT_CALL_VOLUME;
 }catch{return DEFAULT_CALL_VOLUME}
}
export function saveCallVolume(value:number){
 try{window.localStorage.setItem(CALL_VOLUME_KEY,String(value))}catch{/* Storage can be unavailable. */}
}
export function uiMessage(value:unknown){return String(value||"語音連線發生問題").replace(/gemini-[0-9A-Za-z.-]+/gi,"語音服務")}
export function classifyError(value:unknown):Exclude<LiveErrorKind,null>{
 const text=String(value||"").toLowerCase();
 if(/api.?key|\b401\b|\b403\b|unauth|permission denied.*key|尚未設定 gemini/.test(text))return"key";
 if(/notallowed|permission|麥克風|microphone|getusermedia|audio capture/.test(text))return"mic";
 if(/network|websocket|socket|timeout|timed out|連線|connection|\b1006\b/.test(text))return"network";
 return"generic";
}
