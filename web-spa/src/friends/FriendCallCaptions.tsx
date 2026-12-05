import type {LearningFeedbackByTurn} from "../live/learningFeedback.mjs";
import {useEffect,useMemo,useRef,useState,type ReactNode} from "react";
import {useTranslation} from "react-i18next";
import {geminiKey} from "../lib/runtime";
import type {NativeLanguage} from "../teacher/teacherLocale";
import {callTranslationRows,splitCallSentences} from "./callSentence.mjs";
import {translateCallSentence} from "./callTranslate";
import {FriendCallBubbleList} from "./FriendCallBubbleList";
import type {SuggestedReply} from "../live/suggestReplies";
type Turn={id?:string;input?:string;output?:string};
type Props={recognitionInterrupted?:boolean;learningFeedback?:LearningFeedbackByTurn;name:string;turns:ReadonlyArray<Turn>;input:string;output:string;learningLanguage:string;nativeLanguage:NativeLanguage;speaking:boolean;speakerAvatar?:ReactNode;waitingText?:string;replyExtra?:ReactNode;visualReply?:{keys:ReadonlyArray<number|"stream">;standalone?:ReadonlyArray<{id:number;before:number;content:ReactNode}>;revision:string;focusKey:string;passive?:boolean;renderCaption?:(text:string,language:string,key?:number|"stream")=>ReactNode;kind?:(key:number|"stream")=>string;render:(key:number|"stream")=>ReactNode};headerAccessory?:ReactNode;translationEnabled?:boolean;completedHints?:ReadonlyMap<string,SuggestedReply[]>;suggestionsEnabled?:boolean};
type Translator={translate(text:string):Promise<string>;destroy?():void};
type Factory={availability(v:{sourceLanguage:string;targetLanguage:string}):Promise<"available"|"downloadable"|"downloading"|"unavailable">;create(v:{sourceLanguage:string;targetLanguage:string}):Promise<Translator>};
type Browser={factory:Factory|null;status:"checking"|"available"|"downloadable"|"downloading"|"unavailable";instance:Translator|null;promise:Promise<void>|null;closed:boolean};
type Part={source:string;text:string;status:"pending"|"working"|"done"|"key"|"failed"};
type Batch={raw:string;closed:number;final:boolean;cancelled:boolean;parts:Part[]};
const newBatch=():Batch=>({raw:"",closed:0,final:false,cancelled:false,parts:[]});
const PREF="crew_friend_call_translation_v1";
const LANG:Record<string,string>={"英文":"en","日文":"ja","韓文":"ko","中文":"zh","華語":"zh","繁體中文":"zh","簡體中文":"zh","西班牙文":"es","法文":"fr","德文":"de","義大利文":"it","越南文":"vi","泰文":"th","印尼文":"id","葡萄牙文":"pt"};
function initial(){try{return localStorage.getItem(PREF)!=="off"}catch{return true}}
function browserCode(language:string){return language==="zh-TW"?"zh-Hant":language==="zh-CN"?"zh":language.split("-")[0]}
export function FriendCallCaptions({name,turns,learningFeedback,input,output,recognitionInterrupted,learningLanguage,nativeLanguage,speaking,speakerAvatar,waitingText,replyExtra,visualReply,headerAccessory,translationEnabled,completedHints,suggestionsEnabled=false}:Props){
 const {t}=useTranslation("voice");
 const [localEnabled]=useState(initial);
 const enabled=translationEnabled??localEnabled;
 const [,setRevision]=useState(0);
 const streamRef=useRef(newBatch()),completedRef=useRef(new Map<string,Batch>());
 const countRef=useRef(turns.length),suspendedRef=useRef("");
 const queueRef=useRef<{batch:Batch;part:Part}[]>([]),activeRef=useRef(new Map<Part,AbortController>());
 const flushRef=useRef<()=>void>(()=>{}),browserRef=useRef<Browser|null>(null);
 const heardInputRef=useRef(input.trim());
 const latestReply=useMemo(()=>[...turns].reverse().find(v=>v.output?.trim())?.output?.trim()||"",[turns]);
 const source=LANG[learningLanguage]||"en";
 const needTranslation=source.split("-")[0]!==nativeLanguage.split("-")[0];
 const currentReply=output.trim();
 const visibleTranslation=streamRef.current.final?[]:callTranslationRows(streamRef.current.parts);
 const historicalTranslations=new Map([...completedRef.current].map(([id,batch])=>[id,callTranslationRows(batch.parts)]));
 const publish=()=>setRevision(v=>v+1);
 const discard=(batch:Batch)=>{
  batch.cancelled=true;
  queueRef.current=queueRef.current.filter(job=>job.batch!==batch);
  for(const part of batch.parts){activeRef.current.get(part)?.abort();activeRef.current.delete(part)}
 };
 const fresh=()=>{if(!streamRef.current.final)discard(streamRef.current);streamRef.current=newBatch();publish();return streamRef.current};
 const cancel=()=>{discard(streamRef.current);for(const batch of completedRef.current.values())discard(batch);completedRef.current.clear();streamRef.current=newBatch();suspendedRef.current="";publish()};
 const startBrowser=(session:Browser)=>{
  if(session.closed||!session.factory||session.promise||session.instance||session.status==="unavailable")return;
  const from=browserCode(source),to=browserCode(nativeLanguage);
  session.promise=session.factory.create({sourceLanguage:from,targetLanguage:to}).then(item=>{
   if(session.closed){item.destroy?.();return}
   session.instance=item;flushRef.current();
  }).catch(()=>{if(!session.closed){session.status="unavailable";flushRef.current()}});
 };
 const flush=()=>{
  if(!enabled||!needTranslation)return;
  const browser=browserRef.current,useKey=!!geminiKey();
  if(!useKey&&(!browser||browser.status==="checking"||(!browser.instance&&browser.status!=="unavailable")))return;
  while(queueRef.current.length&&activeRef.current.size<(useKey?2:1)){
   const job=queueRef.current.shift()!,{batch,part}=job;if(batch.cancelled||part.status!=="pending")continue;
   if(!useKey&&!browser?.instance){part.status="key";publish();continue}
   const controller=new AbortController();activeRef.current.set(part,controller);part.status="working";publish();
   const onText=(value:string)=>{if(batch.cancelled||controller.signal.aborted)return;part.text=value;publish()};
   const task=useKey?translateCallSentence(part.source,source,nativeLanguage,onText,controller.signal):browser!.instance!.translate(part.source).then(value=>{onText(String(value).trim());return String(value).trim()});
   void task.then(value=>{if(batch.cancelled||controller.signal.aborted)return;part.text=value;part.status=value?"done":"failed";publish()}).catch(error=>{if(batch.cancelled||controller.signal.aborted)return;part.text="";part.status=error?.message==="key"?"key":"failed";publish()}).finally(()=>{activeRef.current.delete(part);flushRef.current()});
  }
 };
 flushRef.current=flush;
 const enqueue=(batch:Batch,text:string)=>{if(!text||!enabled||!needTranslation)return;const part:Part={source:text,text:"",status:"pending"};batch.parts.push(part);queueRef.current.push({batch,part});publish();flushRef.current()};
 const advance=(text:string,final:boolean)=>{
  let batch=streamRef.current;
  const {sentences,tail}=splitCallSentences(text);
  if(batch.closed>sentences.length||batch.parts.slice(0,batch.closed).some((part,i)=>part.source!==sentences[i]))batch=fresh();
  for(let i=batch.closed;i<sentences.length;i++)enqueue(batch,sentences[i]);
  batch.closed=sentences.length;batch.raw=text;
  if(final&&!batch.final){if(tail)enqueue(batch,tail);batch.final=true}
  return batch;
 };
 // Only mounted during an active telephone call: restore the exact prior browser chrome color.
 useEffect(()=>{const meta=document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');if(!meta)return;const previous=meta.getAttribute("content");meta.setAttribute("content","#000");return()=>{if(previous===null)meta.removeAttribute("content");else meta.setAttribute("content",previous)}},[]);
 // The browser model is prepared once per language pair, then reused throughout the call.
 useEffect(()=>{
  const session:Browser={factory:null,status:"checking",instance:null,promise:null,closed:false};browserRef.current=session;
  if(!geminiKey()){
   const factory=(globalThis as unknown as {Translator?:Factory}).Translator;
   if(!factory){session.status="unavailable";flushRef.current()}
   else{session.factory=factory;void factory.availability({sourceLanguage:browserCode(source),targetLanguage:browserCode(nativeLanguage)}).then(status=>{
    if(session.closed)return;session.status=status;
    if(status==="available")startBrowser(session);
    else flushRef.current();
   }).catch(()=>{if(!session.closed){session.status="unavailable";flushRef.current()}})}
  }
  return()=>{session.closed=true;session.instance?.destroy?.();session.instance=null;browserRef.current=null};
 },[source,nativeLanguage]);
 useEffect(()=>{cancel();countRef.current=turns.length},[enabled,needTranslation,source,nativeLanguage]);
 // Bind the streaming batch to the committed caption ID; its pending jobs keep running
 // independently when the next reply arrives. Identical spoken text is not an identity.
 useEffect(()=>{
  if(!enabled||!needTranslation)return;
  if(turns.length<countRef.current){cancel();countRef.current=0}
  if(turns.length>countRef.current){
   for(let index=countRef.current;index<turns.length;index++){
    const turn=turns[index],complete=turn.output?.trim();if(!complete)continue;
    if(streamRef.current.final||streamRef.current.raw&&!complete.startsWith(streamRef.current.raw))fresh();
    const batch=advance(complete,true);
    completedRef.current.set(turn.id||"caption-"+index,batch);publish();
   }
   countRef.current=turns.length;
  }
  if(!currentReply||currentReply===suspendedRef.current||streamRef.current.final&&currentReply===latestReply)return;
  suspendedRef.current="";
  if(streamRef.current.final||streamRef.current.raw&&!currentReply.startsWith(streamRef.current.raw))fresh();
  if(currentReply!==streamRef.current.raw)advance(currentReply,false);
 },[turns,currentReply,latestReply,enabled,needTranslation,source,nativeLanguage]);
 // Cancel only the unfinished draft on interruption; completed batches remain associated with their own IDs.
 useEffect(()=>{
  const interrupt=()=>{suspendedRef.current=streamRef.current.raw;fresh()};
  window.addEventListener("crew-friend-call-interrupt",interrupt);
  return()=>{window.removeEventListener("crew-friend-call-interrupt",interrupt);cancel()};
 },[source,nativeLanguage]);
 useEffect(()=>{const previous=heardInputRef.current;heardInputRef.current=input.trim();if(input.trim()&&input.trim()!==previous&&!speaking&&streamRef.current.raw&&!streamRef.current.final){suspendedRef.current=streamRef.current.raw;fresh()}},[input,speaking,currentReply]);
 useEffect(()=>{if(enabled){const session=browserRef.current;if(session&&(session.status==="downloadable"||session.status==="downloading"))startBrowser(session)}},[enabled]);
 return <FriendCallBubbleList name={name} turns={turns} learningFeedback={learningFeedback} learningLanguage={learningLanguage} input={input} output={output} source={source} nativeLanguage={nativeLanguage} translationRows={visibleTranslation} historicalTranslations={historicalTranslations} completedHints={completedHints} suggestionsEnabled={suggestionsEnabled} translationEnabled={translationEnabled??localEnabled} needTranslation={needTranslation} speaking={speaking} speakerAvatar={speakerAvatar} waitingText={waitingText||t("callCaptions.waitingForFriend")} youLabel={t("friendLive.youSaid")} recognizingLabel={recognitionInterrupted?"":t("callCaptions.recognizing")} recognizedLabel={t("callCaptions.recognized")} translateStatus={value=>t(value==="needsKey"?"callCaptions.needsKey":value==="translateFailed"?"callCaptions.translateFailed":"callCaptions.translating")} headerAccessory={headerAccessory} replyExtra={replyExtra} visualReply={visualReply}/>;
}
