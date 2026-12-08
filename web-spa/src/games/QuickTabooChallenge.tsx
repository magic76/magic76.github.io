import {useCallback,useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {useTeacherStore} from "../store/teacherStore";
import {useLiveSession} from "../live/useLiveSession";
import {GuestLiveStarter} from "../live/GuestLiveStarter";
import {FriendCallControls} from "../friends/FriendCallControls";
import {FriendAvatar} from "../friends/FriendAvatar";
import {geminiKey,type LiveTurn} from "../lib/runtime";
import {type GuestTrialGrant} from "../lib/guestTrial";
import {trackUsageEvent} from "../analytics/usage";
import {resolveGameVoice,useGameVoice} from "./GameVoicePicker";
import {type MiniFriend} from "./MiniGameFrame";
import {type TabooCard,type TabooLevel} from "./tabooEngine";
import {QUICK_TABOO_SECONDS,judgeQuickTaboo,quickTabooDeck,quickTabooSecondsLeft,type QuickTabooResult,type QuickTabooOutcome} from "./quickTaboo";
import "./quickTaboo.css";

const copy={
 zh:["禁語挑戰","兩分鐘內用英文描述，讓 AI 猜出單字。不能說出目標單字或下方禁語。","開始口說","簡單","進階","禁語","直接用英文描述","跳過","答對","禁語違規","再給一點線索","AI 猜了","挑戰結束","再玩一次","經典玩法","連線中…","通話未完成，請重試","本輪單字","通話時間與遊戲倒數分開計算","尚未答題"],
 ja:["NGワードチャレンジ","2分間で英語の説明をしてAIに単語を当ててもらおう。答えとNGワードは禁止。","音声で開始","初級","中級","NGワード","英語で説明しよう","スキップ","正解","NGワード使用","もう少しヒントを","AIの予想","終了","もう一度","通常モード","接続中…","通話が終了しました。再試行してください","今回の単語","通話時間とゲーム時間は別々です","まだ回答がありません"],
 en:["Quick Taboo","Describe words in English for two minutes. Don't say the target word or the forbidden words. Let AI guess.","Start speaking","Easy","Intermediate","Forbidden words","Describe it in English","Skip","Correct","Forbidden word","Give another clue","AI guessed","Challenge complete","Play again","Classic mode","Connecting…","Call ended before completion. Try again.","Words this round","Call time and game time are counted separately","No answers yet"]
};
export function quickTabooTitle(locale:string){return (locale.startsWith("zh")?copy.zh:locale.startsWith("ja")?copy.ja:copy.en)[0];}
export function QuickTabooChallenge({friend}:{friend:MiniFriend}){
 const {i18n}=useTranslation("games");
 const locale=i18n.resolvedLanguage||"en",labels=locale.startsWith("zh")?copy.zh:locale.startsWith("ja")?copy.ja:copy.en;
 const nativeLanguage=useTeacherStore(s=>s.nativeLanguage);
 const {gameVoice}=useGameVoice();
 const [phase,setPhase]=useState<"ready"|"connecting"|"playing"|"done">("ready");
 const [level,setLevel]=useState<TabooLevel>("easy"),[seconds,setSeconds]=useState(QUICK_TABOO_SECONDS);
 const [card,setCard]=useState<TabooCard>(),[results,setResults]=useState<QuickTabooResult[]>([]);
 const [guess,setGuess]=useState(""),[hint,setHint]=useState<"retry"|"correct"|"violation"|"skip"|null>(null),[error,setError]=useState(false);
 const round=useRef({deck:[] as TabooCard[],index:0,deadline:0,active:false,starting:false,seen:new Set<string>(),pending:false,results:[] as QuickTabooResult[]});
 const complete=useCallback((failed=false)=>{
  const r=round.current;
  if(!r.active&&!r.starting)return false;
  const wasActive=r.active;r.active=false;r.starting=false;r.pending=false;
  if(wasActive)trackUsageEvent("game_completed","taboo");
  setError(failed);setPhase("done");return true;
 },[]);
 function advance(outcome:QuickTabooOutcome,forbidden?:string){
  const r=round.current,current=r.deck[r.index];
  if(!r.active||!current||Date.now()>=r.deadline)return;
  const next={word:current.word,meaning:current.zh,outcome,forbidden};
  r.results=[...r.results,next];setResults(r.results);setHint(outcome);
  r.index++;r.pending=false;setCard(r.deck[r.index]);
 }
 function observed(turn:LiveTurn){
  const r=round.current,current=r.deck[r.index];
  if(!r.active||!current||!r.pending||Date.now()>=r.deadline||!turn.input?.trim()||!turn.output?.trim())return;
  const id=turn.id;
  if(id&&r.seen.has(id))return;
  if(id)r.seen.add(id);
  r.pending=false;
  const result=judgeQuickTaboo(current,turn.input,turn.output);
  setGuess(result.guess);
  if(result.outcome==="retry"){setHint("retry");return}
  advance(result.outcome,result.forbidden);
 }
 const live=useLiveSession({
  pageKey:"crew-play-mini-taboo-direct-quick-"+friend.id,title:"Quick Taboo · "+friend.name,
  system:"You are "+friend.name+", an English word guessing partner. The player privately sees a target and forbidden words. You cannot see them. After EACH description give exactly one short natural English guess, with ONE candidate only, e.g. Could it be a banana? Never claim the game verified your guess or score. No greeting beyond the opening, explanation, praise, questions other than the guess, or extra candidates. A new clue may describe a new word. Do not save any memories.",
  openingPrompt:"Say only: Ready!",voice:resolveGameVoice(gameVoice,friend.voice),language:"English",nativeLanguage,
  sessionKind:"friend",persistHistory:false,teacherReport:false,
  onInputSpeech:()=>{if(round.current.active)round.current.pending=true},
  onObservedExchange:observed
 });
 const stop=live.stop;
 const finish=useCallback((failed=false)=>{
  if(complete(failed))void stop(true);
 },[complete,stop]);
 useEffect(()=>{
  if(phase==="connecting"&&live.state==="listening"&&round.current.starting){
   const r=round.current;r.starting=false;r.active=true;r.deadline=Date.now()+QUICK_TABOO_SECONDS*1000;
   setSeconds(QUICK_TABOO_SECONDS);setPhase("playing");trackUsageEvent("game_started","taboo");
  }
  if((phase==="connecting"||phase==="playing")&&(live.state==="error"||live.state==="ended"))complete(true);
 },[phase,live.state,complete]);
 useEffect(()=>{
  if(phase!=="playing")return;
  const tick=()=>{
   const r=round.current,remaining=quickTabooSecondsLeft(r.deadline,Date.now());
   setSeconds(remaining);
   if(remaining===0||!r.deck[r.index])finish();
  };
  const id=window.setInterval(tick,100);tick();
  return()=>window.clearInterval(id);
 },[phase,finish,card]);
 const active=["requesting-mic","connecting","listening","speaking","ending","reporting"].includes(live.state);
 async function start(grant?:GuestTrialGrant){
  if(round.current.starting||round.current.active||active)return;
  const deck=quickTabooDeck(level);
  if(!deck.length){setError(true);return}
  round.current={deck,index:0,deadline:0,active:false,starting:true,seen:new Set(),pending:false,results:[]};
  setCard(deck[0]);setResults([]);setGuess("");setHint(null);setError(false);setSeconds(QUICK_TABOO_SECONDS);setPhase("connecting");
  try{await live.start(grant)}catch{complete(true)}
 }
 const correct=results.filter(r=>r.outcome==="correct").length;
 const canSkip=phase==="playing"&&live.state==="listening"&&live.voicePhase==="idle"&&!round.current.pending;
 return <div className="crew-play-page crew-mini-page crew-quick-taboo">
  <header className="crew-play-game-header crew-play-game-header--compact">
   <Link className="crew-play-back" to="/games/taboo">← {labels[14]}</Link>
   <h1>{labels[0]}</h1>
   {phase==="ready"&&<p>{labels[1]}</p>}
  </header>
  <section className="crew-mini-panel crew-quick-taboo-panel">
   <div className="crew-play-friend-name"><FriendAvatar friend={friend}/><strong>{friend.name}</strong></div>
   {phase==="ready"?<>
    <div className="crew-mini-segments" role="group" aria-label={labels[0]}>
     <button type="button" aria-pressed={level==="easy"} onClick={()=>setLevel("easy")}>{labels[3]}</button>
     <button type="button" aria-pressed={level==="medium"} onClick={()=>setLevel("medium")}>{labels[4]}</button>
    </div>
    {geminiKey()?<button className="crew-mini-primary" type="button" onClick={()=>void start()}>{labels[2]}</button>:<GuestLiveStarter role="friend" allowPaid onGrant={start}/>}
    {error&&<p role="alert">{labels[16]}</p>}
   </>:null}
   {phase==="connecting"?<p role="status">{labels[15]}</p>:null}
   {phase==="playing"&&card?<><div className="crew-quick-taboo-stats"><strong role="timer" aria-live="off">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,"0")}</strong><span>{labels[8]} {correct}</span></div>
    <div className="crew-taboo-timer-track" role="progressbar" aria-label={labels[0]} aria-valuemin={0} aria-valuemax={QUICK_TABOO_SECONDS} aria-valuenow={seconds}><span style={{width:seconds/QUICK_TABOO_SECONDS*100+"%"}}/></div>
    <div className="crew-taboo-prompt"><h2 className="crew-mini-target">{card.word}{locale.startsWith("zh")&&<small>{card.zh}</small>}</h2>
     <span>{labels[5]}</span><div className="crew-mini-banned">{card.banned.map(word=><span key={word}>{word}</span>)}</div><p>{labels[6]}</p>
    </div>
    <div role="status" className="crew-quick-taboo-guess">{hint==="correct"?labels[8]+" · "+results.at(-1)?.word:hint==="violation"?labels[9]+" · "+results.at(-1)?.forbidden:hint==="retry"?(guess?labels[11]+": "+guess+" · ":"")+labels[10]:null}</div>
    <button type="button" className="crew-mini-subtle" disabled={!canSkip} onClick={()=>{if(canSkip&&!round.current.pending){setGuess("");advance("skip")}}}>{labels[7]}</button>
   </>:null}
   {active&&phase!=="ready"?<><FriendCallControls live={live} onEnd={()=>finish()} showVoiceBalance/><small>{labels[18]}</small></>:null}
   {phase==="done"?<div className="crew-mini-result">
    <h2>{labels[12]} · {labels[8]} {correct}</h2>{error&&<p role="alert">{labels[16]}</p>}
    <h3>{labels[17]}</h3>
    {results.length?<ol className="crew-mini-vocab">{results.map(r=><li key={r.word}><span><strong>{r.word}</strong>{locale.startsWith("zh")&&<small>{r.meaning}</small>}</span><em>{r.outcome==="correct"?labels[8]:r.outcome==="skip"?labels[7]:labels[9]+" · "+r.forbidden}</em></li>)}</ol>:<p>{labels[19]}</p>}
    <button type="button" className="crew-mini-primary" disabled={active} onClick={()=>{setPhase("ready");setError(false)}}>{labels[13]}</button>
   </div>:null}
  </section>
 </div>;
}
