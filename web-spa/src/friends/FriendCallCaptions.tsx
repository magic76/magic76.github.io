import {CaptionSpeaking} from "../live/WordRevealText";
import type {PronunciationFinding} from "../teacher/pronunciationFeedback";
import type {LearningFeedbackByTurn} from "../live/learningFeedback.mjs";
import {useCallback,useEffect,useMemo,useRef,useState,type ReactNode} from "react";
import {useTranslation} from "react-i18next";
import {geminiKey} from "../lib/runtime";
import type {NativeLanguage} from "../teacher/teacherLocale";
import {callTranslationRows,splitCallSentences} from "./callSentence.mjs";
import {translateWithProvider} from "../live/secondLiveProvider";
import {FriendCallBubbleList} from "./FriendCallBubbleList";
import type {SuggestedReply} from "../live/suggestReplies";
import type {TurnAssist} from "../live/useSuggestedReplies";
type Turn={id?:string;input?:string;output?:string;photo?:string};
type Props={photo?:string;recognizingPending?:boolean;learnerDraft?:string;inlineLearning?:boolean;guestAuxiliary?:boolean;recognitionInterrupted?:boolean;learningFeedback?:LearningFeedbackByTurn;name:string;turns:ReadonlyArray<Turn>;input:string;output:string;learningLanguage:string;captionLanguage?:NativeLanguage;nativeLanguage:NativeLanguage;speaking:boolean;speakerAvatar?:ReactNode;compactSpeaker?:boolean;waitingText?:string;replyExtra?:ReactNode;visualReply?:{keys:ReadonlyArray<number|"stream">;arrivalKeys?:ReadonlyArray<string>;standalone?:ReadonlyArray<{id:number;before:number;content:ReactNode}>;revision:string;focusKey:string;passive?:boolean;learnerPronunciation?:(key:number)=>PronunciationFinding|null;renderCaption?:(text:string,language:string,key?:number|"stream",renderText?:(text:string)=>ReactNode)=>ReactNode;kind?:(key:number|"stream")=>string;render:(key:number|"stream")=>ReactNode};headerAccessory?:ReactNode;translationEnabled?:boolean;completedAssists?:ReadonlyMap<string,TurnAssist>;suggestions?:SuggestedReply[];suggestionsEnabled?:boolean};
type Translator={translate(text:string):Promise<string>;destroy?():void};
type Factory={availability(v:{sourceLanguage:string;targetLanguage:string}):Promise<"available"|"downloadable"|"downloading"|"unavailable">;create(v:{sourceLanguage:string;targetLanguage:string}):Promise<Translator>};
type Browser={factory:Factory|null;status:"checking"|"available"|"downloadable"|"downloading"|"unavailable";instance:Translator|null;promise:Promise<void>|null;closed:boolean};
type Part={source:string;text:string;status:"pending"|"working"|"done"|"key"|"failed"};
const PREF="crew_friend_call_translation_v1";
const LANG:Record<string,string>={"英文":"en","日文":"ja","韓文":"ko","中文":"zh","華語":"zh","繁體中文":"zh","簡體中文":"zh","西班牙文":"es","法文":"fr","德文":"de","義大利文":"it","越南文":"vi","泰文":"th","印尼文":"id","葡萄牙文":"pt"};
function initial(){try{return localStorage.getItem(PREF)!=="off"}catch{return true}}
function browserCode(language:string){return language==="zh-TW"?"zh-Hant":language==="zh-CN"?"zh":language.split("-")[0]}
export function FriendCallCaptions({inlineLearning=false,photo,recognizingPending,learnerDraft,guestAuxiliary=false,name,turns,learningFeedback,input,output,recognitionInterrupted,learningLanguage,captionLanguage,nativeLanguage,speaking,speakerAvatar,compactSpeaker=false,waitingText,replyExtra,visualReply,headerAccessory,translationEnabled,completedAssists,suggestions=[],suggestionsEnabled=false}:Props){
 const {t}=useTranslation("voice");
 const captionsRef=useRef<HTMLDivElement>(null),replyRef=useRef<HTMLParagraphElement>(null),translationRef=useRef<HTMLDivElement>(null);
 const [localEnabled]=useState(initial);
 const enabled=translationEnabled??localEnabled;
 const [parts,setParts]=useState<Part[]>([]);
 const historicalTranslationsRef=useRef(new Map<string,Part[]>());
 const partsRef=useRef<Part[]>([]),queueRef=useRef<Part[]>([]),activeRef=useRef(new Map<Part,AbortController>());
 const epochRef=useRef(0),flushRef=useRef<()=>void>(()=>{}),browserRef=useRef<Browser|null>(null);
 const streamRef=useRef({raw:"",closed:0,count:turns.length,completed:"",final:false,suspended:""});
 const heardInputRef=useRef(input.trim());
 const translationConfigRef=useRef<string|null>(null);
 const latestInput=useMemo(()=>[...turns].reverse().find(v=>v.input?.trim())?.input?.trim()||"",[turns]);
 const latestReply=useMemo(()=>[...turns].reverse().find(v=>v.output?.trim())?.output?.trim()||"",[turns]);
 const source=captionLanguage??(LANG[learningLanguage]||"en");
 const needTranslation=source.split("-")[0]!==nativeLanguage.split("-")[0];
 const currentReply=output.trim();
 const visibleTranslation=callTranslationRows(parts);
 const historicalTranslations=new Map(Array.from(historicalTranslationsRef.current,([key,items])=>[key,callTranslationRows(items)] as const));
 // Bridge the render before the completion effect archives the streaming translation.
 const stream=streamRef.current;
 if(enabled&&needTranslation&&stream.raw&&turns.length>stream.count&&visibleTranslation.length){
  const index=turns.length-1,turn=turns[index],key=turn.id||"caption:"+index;
  if(index===stream.count&&!stream.final&&!historicalTranslations.has(key)&&turn.output?.trim().startsWith(stream.raw))historicalTranslations.set(key,visibleTranslation);
 }
 const publish=useCallback(()=>setParts([...partsRef.current]),[]);
 const cancel=useCallback(()=>{epochRef.current++;for(const controller of activeRef.current.values())controller.abort();activeRef.current.clear();queueRef.current=[];partsRef.current=[];historicalTranslationsRef.current.clear();translationConfigRef.current=null;publish()},[publish]);
 const reset=useCallback(()=>{const s=streamRef.current;if(!s.final){const discarded=new Set(partsRef.current);queueRef.current=queueRef.current.filter(part=>!discarded.has(part));for(const part of discarded){activeRef.current.get(part)?.abort();activeRef.current.delete(part)}}partsRef.current=[];s.raw="";s.closed=0;s.completed="";s.final=false;s.suspended="";publish();flushRef.current()},[publish]);
 const startBrowser=useCallback((session:Browser)=>{
  if(session.closed||!session.factory||session.promise||session.instance||session.status==="unavailable")return;
  const from=browserCode(source),to=browserCode(nativeLanguage);
  session.promise=session.factory.create({sourceLanguage:from,targetLanguage:to}).then(item=>{
   if(session.closed){item.destroy?.();return}
   session.instance=item;flushRef.current();
  }).catch(()=>{if(!session.closed){session.status="unavailable";flushRef.current()}});
 },[source,nativeLanguage]);
 const flush=()=>{
  if(!enabled||!needTranslation)return;
  const browser=browserRef.current,useKey=guestAuxiliary||!!geminiKey();
  if(!useKey&&(!browser||browser.status==="checking"||(!browser.instance&&browser.status!=="unavailable")))return;
  while(queueRef.current.length&&activeRef.current.size<(useKey?2:1)){
   const part=queueRef.current.shift()!;if(part.status!=="pending")continue;
   if(!useKey&&!browser?.instance){part.status="key";publish();continue}
   const epoch=epochRef.current,controller=new AbortController();activeRef.current.set(part,controller);part.status="working";publish();
   const onText=(value:string)=>{if(epoch!==epochRef.current||controller.signal.aborted)return;part.text=value;publish()};
   const task=useKey?translateWithProvider(part.source,source,nativeLanguage,onText,controller.signal):browser!.instance!.translate(part.source).then(value=>{onText(String(value).trim());return String(value).trim()});
   void task.then(value=>{if(epoch!==epochRef.current||controller.signal.aborted)return;part.text=value;part.status=value?"done":"failed";publish()}).catch(error=>{if(epoch!==epochRef.current||controller.signal.aborted)return;part.text="";part.status=error?.message==="key"?"key":"failed";publish()}).finally(()=>{if(epoch!==epochRef.current)return;activeRef.current.delete(part);flushRef.current()});
  }
 };
 flushRef.current=flush;
 const enqueue=useCallback((text:string)=>{if(!text||!enabled||!needTranslation)return;const part:Part={source:text,text:"",status:"pending"};partsRef.current.push(part);queueRef.current.push(part);publish();flushRef.current()},[enabled,needTranslation,publish]);
 const advance=useCallback((text:string,final:boolean)=>{
  const s=streamRef.current;
  const {sentences,tail}=splitCallSentences(text);
  if(s.closed>sentences.length||partsRef.current.slice(0,s.closed).some((part,i)=>part.source!==sentences[i]))reset();
  const state=streamRef.current;
  for(let i=state.closed;i<sentences.length;i++)enqueue(sentences[i]);
  state.closed=sentences.length;state.raw=text;
  if(final&&!state.final){if(tail)enqueue(tail);state.final=true}
 },[enqueue,reset]);
 // Only mounted during an active telephone call: restore the exact prior browser chrome color.
 useEffect(()=>{const meta=document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');if(!meta)return;const previous=meta.getAttribute("content");meta.setAttribute("content","#000");return()=>{if(previous===null)meta.removeAttribute("content");else meta.setAttribute("content",previous)}},[]);
 // The browser model is prepared once per language pair, then reused throughout the call.
 useEffect(()=>{
  const session:Browser={factory:null,status:"checking",instance:null,promise:null,closed:false};browserRef.current=session;
  if(!guestAuxiliary&&!geminiKey()){
   const factory=(globalThis as unknown as {Translator?:Factory}).Translator;
   if(!factory){session.status="unavailable";flushRef.current()}
   else{session.factory=factory;void factory.availability({sourceLanguage:browserCode(source),targetLanguage:browserCode(nativeLanguage)}).then(status=>{
    if(session.closed)return;session.status=status;
    if(status==="available")startBrowser(session);
    else flushRef.current();
   }).catch(()=>{if(!session.closed){session.status="unavailable";flushRef.current()}})}
  }
  return()=>{session.closed=true;session.instance?.destroy?.();session.instance=null;browserRef.current=null};
 },[source,nativeLanguage,startBrowser,guestAuxiliary]);
 useEffect(()=>{
  const key=JSON.stringify([enabled,needTranslation,source,nativeLanguage]);
  if(translationConfigRef.current===key)return;
  cancel();reset();streamRef.current.count=turns.length;
  translationConfigRef.current=key;
 },[enabled,needTranslation,source,nativeLanguage,cancel,reset,turns.length]);
 // A fresh stream that is not an extension of the prior reply is a new AI turn.
 useEffect(()=>{
  if(!enabled||!needTranslation)return;
  const s=streamRef.current;
  if(turns.length>s.count){
   for(let index=s.count;index<turns.length;index++){
    const turn=turns[index];if(!turn.output?.trim())continue;
    const complete=turn.output.trim();
    if(s.final||s.raw&&!complete.startsWith(s.raw))reset();
    advance(complete,true);s.completed=complete;s.final=true;
    historicalTranslationsRef.current.set(turn.id||"caption:"+index,partsRef.current);
    publish();
   }
   s.count=turns.length;
  }
  if(!currentReply||currentReply===s.suspended||s.final&&currentReply===s.completed)return;
  if(s.final||s.raw&&!currentReply.startsWith(s.raw))reset();
  if(currentReply!==s.raw){s.final=false;advance(currentReply,false)}
 },[turns,currentReply,enabled,needTranslation,source,nativeLanguage,advance,publish,reset]);
 // Interrupt button and server-side break both invalidate in-flight work; epoch guards late responses.
 useEffect(()=>{
  const interrupt=()=>{const stale=currentReply;reset();streamRef.current.suspended=stale};
  window.addEventListener("crew-friend-call-interrupt",interrupt);
  return()=>{window.removeEventListener("crew-friend-call-interrupt",interrupt)};
 },[currentReply,reset]);
 // Only end a translation session on unmount or a language change, not a subtitle update.
 useEffect(()=>()=>cancel(),[source,nativeLanguage,cancel]);
 // Server interruption usually begins a fresh user transcript before the old AI turn completes.
 useEffect(()=>{const previous=heardInputRef.current;heardInputRef.current=input.trim();if(input.trim()&&input.trim()!==previous&&!speaking&&streamRef.current.raw&&!streamRef.current.final){const stale=currentReply;reset();streamRef.current.suspended=stale}},[input,speaking,currentReply,reset]);
 // Keep the spoken original readable; the friend's primary avatar already identifies the speaker.
 useEffect(()=>{const el=replyRef.current;if(el)el.scrollTop=el.scrollHeight;const pane=captionsRef.current;if(pane)pane.scrollTop=0},[latestReply,currentReply]);
 useEffect(()=>{const el=translationRef.current;if(el)el.scrollTop=el.scrollHeight},[parts]);
 useEffect(()=>{if(enabled){const session=browserRef.current;if(session&&(session.status==="downloadable"||session.status==="downloading"))startBrowser(session)}},[enabled,startBrowser]);
 return <CaptionSpeaking.Provider key={name} value={speaking}><FriendCallBubbleList inlineLearning={inlineLearning} photo={photo} recognizingPending={recognizingPending} learnerDraft={learnerDraft} name={name} turns={turns} learningFeedback={learningFeedback} learningLanguage={learningLanguage} input={input} output={output} source={source} nativeLanguage={nativeLanguage} translationRows={visibleTranslation} historicalTranslations={historicalTranslations} completedAssists={completedAssists} suggestions={suggestions} suggestionsEnabled={suggestionsEnabled} translationEnabled={translationEnabled??localEnabled} needTranslation={needTranslation} speaking={speaking} speakerAvatar={speakerAvatar} compactSpeaker={compactSpeaker} waitingText={waitingText||t("callCaptions.waitingForFriend")} youLabel={t("friendLive.youSaid")} recognizingLabel={recognitionInterrupted?"":t("callCaptions.recognizing")} recognizedLabel={t("callCaptions.recognized")} translateStatus={value=>t(value==="needsKey"?"callCaptions.needsKey":value==="translateFailed"?"callCaptions.translateFailed":"callCaptions.translating")} headerAccessory={headerAccessory} replyExtra={replyExtra} visualReply={visualReply}/></CaptionSpeaking.Provider>;
}
