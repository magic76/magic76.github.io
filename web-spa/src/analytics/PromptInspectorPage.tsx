import {lazy,Suspense,useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {armPromptInspection,clearPromptInspection,promptInspectionState} from "../live/promptInspection";
import {coachRules,coachPolicy,fallbackPolicy,READING_AUTO_OPENING,READING_SELECTED_OPENING} from "../teacher/pronunciationCoachPolicy";
import {PRONUNCIATION_DISPLAY_POLICY} from "../teacher/pronunciationFeedback";
import {DEFAULT_TEACHER_OPENING,LEAN_TEACHER_OPENING,LEAN_TEACHER_CONTINUE,REVIEW_TEACHER_OPENING,REVIEW_TEACHER_POLICY,TEACHER_CURRENT_FACTS} from "../teacher/teacherOpeningPrompts";
import {teacherNaturalRhythmPrompt} from "../teacher/teacherPolicy";
import {NATURAL_SESSION_OPENING_RULES,TEACHER_PROFILES,teacherIdentityPrompt} from "../teacher/teacherProfiles";
import {CREW_FRIENDS} from "../friends/friendProfiles";
import {LIVE_VOICES} from "../live/voiceIdentity";
import {TARGET_LANGUAGES} from "../teacher/targetLanguages";
import {NATIVE_LANGUAGES,nativeLanguageName} from "../teacher/teacherLocale";
import {teacherLanguageRule,teacherLanguageReminder} from "../teacher/teacherLanguage";
import {friendLanguageRule,friendLanguageReminder} from "../friends/friendLanguage";
import {readingLanguagePolicy,readingLanguageDirective} from "../teacher/readingLanguagePolicy";
import {naturalSpeechDelivery} from "../live/naturalSpeechDelivery.mjs";
import {LEARNING_FEEDBACK_POLICY} from "../live/learningFeedback.mjs";
import {LIVE_RENDER_POLICY} from "../teacher/liveReplyLayout";
import {currentBuild} from "../runtime/buildUpdates";
import "./usage-dashboard.css";

const PromptSceneReview=lazy(()=>import("./PromptSceneReview"));
const ContextAbLab=lazy(()=>import("./ContextAbLab"));

// Only authored constants and pure, fixed-argument builders. Never call a memory,
// history, user-profile or session-system builder to construct this catalog.
const catalog={
 blocks:[
  {id:"teacher.rhythm",source:"teacher/teacherPolicy.ts",text:teacherNaturalRhythmPrompt()},
  {id:"teacher.opening.rules",source:"teacher/teacherProfiles.ts",text:NATURAL_SESSION_OPENING_RULES},
  {id:"teacher.opening.default",source:"teacher/teacherOpeningPrompts.ts",text:DEFAULT_TEACHER_OPENING},
  {id:"teacher.opening.lean",source:"teacher/teacherOpeningPrompts.ts",text:LEAN_TEACHER_OPENING},
  {id:"teacher.opening.continue",source:"teacher/teacherOpeningPrompts.ts",text:LEAN_TEACHER_CONTINUE},
  {id:"teacher.opening.review",source:"teacher/teacherOpeningPrompts.ts",text:REVIEW_TEACHER_OPENING},
  {id:"teacher.review",source:"teacher/teacherOpeningPrompts.ts",text:REVIEW_TEACHER_POLICY},
  {id:"teacher.current-facts",source:"teacher/teacherOpeningPrompts.ts",text:TEACHER_CURRENT_FACTS},
  {id:"reading.assessment",source:"teacher/pronunciationCoachPolicy.ts",text:coachRules},
  {id:"reading.display",source:"teacher/pronunciationCoachPolicy.ts",text:coachPolicy},
  {id:"reading.fallback",source:"teacher/pronunciationCoachPolicy.ts",text:fallbackPolicy},
  {id:"reading.feedback",source:"teacher/pronunciationFeedback.ts",text:PRONUNCIATION_DISPLAY_POLICY},
  {id:"reading.opening.auto",source:"teacher/pronunciationCoachPolicy.ts",text:READING_AUTO_OPENING},
  {id:"reading.opening.selected",source:"teacher/pronunciationCoachPolicy.ts",text:READING_SELECTED_OPENING},
  {id:"shared.board",source:"teacher/liveReplyLayout.ts",text:LIVE_RENDER_POLICY},
  {id:"shared.feedback",source:"live/learningFeedback.mjs",text:LEARNING_FEEDBACK_POLICY},
  ...(["teacher","friend","scene","pronunciation"] as const).map(mode=>({id:"voice."+mode,source:"live/naturalSpeechDelivery.mjs",text:naturalSpeechDelivery(mode)}))
 ],
 roles:[...TEACHER_PROFILES.map(p=>p.id),...CREW_FRIENDS.map(p=>p.id)],
 languages:[...TARGET_LANGUAGES.flatMap(p=>[p.code,p.value,p.spoken]),...NATIVE_LANGUAGES.map(p=>p[0])],
 voices:LIVE_VOICES,
 models:["gemini-3.8-live","gemini-3.1-flash-live-preview","gemini-2.5-flash-native-audio-preview-12-2025","gemini-2.5-flash-native-audio-preview-09-2025","gemini-2.0-flash-live-001"],
 tools:["render_reply","focus_teaching_board","advance_course_stage","show_reading_passage","show_learning_feedback","save_friend_memory"],
 blocksFor:(feature:string,role:string,language:string,nativeLanguage:string)=>{
  const target=TARGET_LANGUAGES.find(p=>p.code===language||p.value===language||p.spoken===language);
  const native=NATIVE_LANGUAGES.find(p=>p[0]===nativeLanguage)?.[0];
  if(!target||!native)return [];
  if(feature==="friend")return (["natural","bilingual","immersion"] as const).flatMap(mode=>[
   {id:"friend.language.rule",source:"friends/friendLanguage.ts",text:friendLanguageRule(target.value,native,mode)},
   {id:"friend.language.reminder",source:"friends/friendLanguage.ts",text:friendLanguageReminder(target.value,native,mode)}
  ]);
  if(feature==="reading")return [
   {id:"reading.language",source:"teacher/readingLanguagePolicy.ts",text:readingLanguagePolicy(target.code,target.spoken)},
   ...(["beginner","bilingual","immersion"] as const).map(mode=>({id:"reading.language.control",source:"teacher/readingLanguagePolicy.ts",text:readingLanguageDirective(target.spoken,nativeLanguageName(native),mode)}))
  ];
  const languageBlocks=(["beginner","bilingual","immersion"] as const).flatMap(mode=>(["auto","A1","A2","B1","B2"] as const).flatMap(level=>[
   {id:"teacher.language.rule",source:"teacher/teacherLanguage.ts",text:teacherLanguageRule(target.value,native,mode,level)},
   {id:"teacher.language.reminder",source:"teacher/teacherLanguage.ts",text:teacherLanguageReminder(target.value,native,mode,level)}
  ]));
  const profile=TEACHER_PROFILES.find(p=>p.id===role);
  if(profile)for(const compact of [false,true])languageBlocks.push({id:compact?"teacher.identity.lean":"teacher.identity",source:"teacher/teacherProfiles.ts",text:teacherIdentityPrompt(profile,true,compact)});
  return languageBlocks;
 }
};
type Capture=NonNullable<ReturnType<typeof promptInspectionState>["report"]>;
function Channel({label,channel}:{label:string;channel:Capture["system"]}){
 return <section className="panel section"><h2>{label}</h2><p>{channel.chars.toLocaleString()} 字元 · 遮蔽 {channel.redactedChars.toLocaleString()} · 已知重複區塊 {channel.duplicates.length}</p>
 {Object.entries(channel.memoryChars).map(([name,chars])=><p className="meta" key={name}>記憶 {name}：{chars.toLocaleString()} 字元</p>)}
 {channel.duplicates.length>0&&<p role="status">重複：{channel.duplicates.join("、")}</p>}
 {channel.segments.map((segment,index)=>segment.id?<details key={index} className="usage-fold"><summary>{segment.id} · {segment.chars} 字元</summary><p className="meta">{segment.source}</p><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{segment.text}</pre></details>:<p key={index} className="meta">[未列入安全清單的內容已遮蔽：{segment.chars} 字元]</p>)}
 </section>;
}
function CallDiagnostics(){
 const [state,setState]=useState(promptInspectionState);
 const [notice,setNotice]=useState("");
 const refresh=()=>setState(promptInspectionState());
 useEffect(()=>{const timer=window.setInterval(()=>setState(promptInspectionState()),1000);return()=>window.clearInterval(timer)},[]);
 const report=state.report;
 async function copy(){if(!report)return;try{await navigator.clipboard.writeText(JSON.stringify({build:currentBuild.commit,report},null,2));setNotice("已複製遮蔽後的診斷資料")}catch{setNotice("無法使用剪貼簿，請直接選取畫面文字")}}
 return <><section className="panel section"><h2>單次通話檢視</h2><p>先啟用，再於同一分頁進入任一支援的通話並正常開始。掛斷後用瀏覽器返回本頁。十分鐘內有效；重新整理、清除或逾時即消失。</p>
 <div className="usage-toolbar"><button type="button" onClick={()=>{armPromptInspection(catalog);setNotice("");refresh()}}>啟用一次擷取</button><button type="button" onClick={()=>{clearPromptInspection();setNotice("");refresh()}}>清除</button>
 {state.armed&&<><Link to="/teacher/live">AI 老師</Link><Link to="/teacher/pronunciation">朗讀糾音</Link><Link to="/friend/live">AI 朋友</Link></>}
 </div><p role="status">{state.armed?"已啟用，等待下一次支援的 Live setup":report?"已擷取一次 setup（不代表模型已確認）":"未啟用擷取"}</p></section>
 {report&&<><section className="panel section"><h2>實際組合資訊</h2><p>Build：{currentBuild.commit||currentBuild.buildId||"未知"}</p><p>{report.feature} · {report.role} · {report.mode}</p><p>語言：{report.language} / {report.nativeLanguage} · 模型：{report.model} · 聲線：{report.voice}</p><p>工具：{report.tools.join("、")||"無"}</p><p className="meta">{new Date(report.capturedAt).toLocaleString("zh-TW")}</p><button type="button" onClick={()=>void copy()}>複製遮蔽後的診斷</button><p role="status">{notice}</p></section><Channel label="System Instruction（已送出）" channel={report.system}/><Channel label="設定的開場指令（非重試或實際開場回合）" channel={report.opening}/></>}
 <section className="panel section"><h2>安全規則清冊</h2><p>固定規則的原始文字。只有確實出現在通話組合中的允許區塊才會顯示在擷取結果；其他內容一律遮蔽。</p>{catalog.blocks.map(block=><details key={block.id} className="usage-fold"><summary>{block.id}</summary><p className="meta">{block.source}</p><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{block.text}</pre></details>)}</section></>;
}
function Inspector(){
 const [contextLab,setContextLab]=useState(()=>typeof window!=="undefined"&&new URLSearchParams(window.location.search).get("context")==="1");
 const [diagnostics,setDiagnostics]=useState(()=>{const capture=promptInspectionState();return capture.armed||capture.report!==null});
 return <><div className="usage-toolbar" role="group" aria-label="提示詞檢視方式">
  <button type="button" aria-pressed={!diagnostics&&!contextLab} onClick={()=>{setContextLab(false);setDiagnostics(false)}}>依場景 Review</button>
  <button type="button" aria-pressed={diagnostics&&!contextLab} onClick={()=>{setContextLab(false);setDiagnostics(true)}}>單次通話診斷</button>
  <button type="button" aria-pressed={contextLab} onClick={()=>setContextLab(true)}>Context A/B 驗證</button>
 </div>{contextLab?<Suspense fallback={<p role="status">載入驗證工具…</p>}><ContextAbLab/></Suspense>:diagnostics?<CallDiagnostics/>:<Suspense fallback={<p role="status">正在載入場景規則…</p>}><PromptSceneReview/></Suspense>}</>;
}
export default function PromptInspectorPage(){
 const [access,setAccess]=useState<"checking"|"allowed"|"denied">("checking");
 useEffect(()=>{
  const controller=new AbortController();
  void fetch("/api/usage/admin",{credentials:"same-origin",cache:"no-store",signal:controller.signal}).then(async response=>response.ok&&(await response.json()).admin===true).then(allowed=>{if(!controller.signal.aborted){if(!allowed)clearPromptInspection();setAccess(allowed?"allowed":"denied")}}).catch(()=>{if(!controller.signal.aborted){clearPromptInspection();setAccess("denied")}});
  return()=>controller.abort();
 },[]);
 return <main className="usage-dashboard"><section className="hero"><span className="kicker hero-context">KOOLO / PRIVATE DIAGNOSTICS</span><h1>Prompt Inspector</h1><p>唯讀 · 本機 · 不上傳個人記憶、聊天內容或金鑰。</p><Link to="/usage">返回管理員後台</Link></section>{access==="allowed"?<Inspector/>:<section className="panel section" role="status">{access==="checking"?"正在驗證管理員身分…":"無法驗證管理員身分，請登入後重試。"}</section>}</main>;
}
