import {useRef,useState} from "react";
import {useCorrectAnswerAdvance} from "./useCorrectAnswerAdvance";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {SPELLING_CHALLENGES,SENTENCE_CHALLENGES,scrambleWord,scrambledSentenceTiles,checkSpelling,checkSentenceOrder} from "./englishSelfStudyGames";
import {learningDeck,addDeckItem} from "./learningDeck";
import {speakLearningText} from "./learningSpeech";
import "./learningFlow.css";
import "./englishSelfStudyGames.css";
type Mode="spelling"|"sentence";
export function EnglishSelfStudyGamesPage(){
 const {i18n}=useTranslation("teacher"),locale=i18n.resolvedLanguage||"en",zh=locale.startsWith("zh");
 const [mode,setMode]=useState<Mode>("spelling"),[index,setIndex]=useState(0),[round,setRound]=useState(0),[typed,setTyped]=useState(""),[selected,setSelected]=useState<number[]>([]),[result,setResult]=useState<boolean|null>(null),[score,setScore]=useState(0),[saveStatus,setSaveStatus]=useState(""),[speechError,setSpeechError]=useState(false);
 const submitted=useRef(false),[reviewPaused,setReviewPaused]=useState(false);
 useCorrectAnswerAdvance(result===true&&!reviewPaused,mode+":"+round+":"+index,next);
 const bank=mode==="spelling"?SPELLING_CHALLENGES:SENTENCE_CHALLENGES,done=index>=bank.length;
 const spelling=mode==="spelling"?SPELLING_CHALLENGES[index]:undefined,sentence=mode==="sentence"?SENTENCE_CHALLENGES[index]:undefined;
 const tiles=sentence?scrambledSentenceTiles(sentence,round):[],target=spelling?.word||sentence?.english||"",translation=spelling?.exampleZh||sentence?.chinese||"";
 function restart(next:Mode=mode){submitted.current=false;setReviewPaused(false);setMode(next);setIndex(0);setRound(v=>v+1);setTyped("");setSelected([]);setResult(null);setScore(0);setSaveStatus("");setSpeechError(false)}
 function submit(){if(done||submitted.current||result!==null)return;submitted.current=true;const correct=spelling?checkSpelling(typed,spelling):sentence?checkSentenceOrder(selected,sentence):false;setResult(correct);if(correct)setScore(v=>v+1)}
 function next(){if(!submitted.current||done)return;submitted.current=false;setReviewPaused(false);setIndex(v=>v+1);setTyped("");setSelected([]);setResult(null);setSaveStatus("");setSpeechError(false)}
 function save(){if(!target)return;try{const list=learningDeck(),exists=list.some(x=>x.originalText.trim().toLowerCase()===target.toLowerCase()&&(x.language||"en")==="en");if(!exists&&list.length>=200){setSaveStatus(zh?"收藏已達 200 筆上限；不會覆蓋舊資料。":"Saved items reached the 200-item limit; nothing was overwritten.");return}
  if(!exists)addDeckItem({category:spelling?"vocab":"phrase",originalText:target,translation,notes:"英文自學遊戲",language:"en"});
  setSaveStatus(zh?"已收藏到既有複習清單。":"Saved to the existing review deck.");
 }catch{setSaveStatus(zh?"目前無法保存，仍可繼續練習。":"Could not save; you can keep playing.")}}
 async function play(){try{setSpeechError(false);await speakLearningText(target,"en")}catch{setSpeechError(true)}}
 return <main className="crew-learning-focus crew-english-games">
  <Link className="btn secondary small" to="/learn">{zh?"← 返回學習":"← Back to learning"}</Link>
  <header className="crew-learning-page-heading"><span className="kicker">A1–B2 · {zh?"英文遊戲":"English games"}</span><h1>{zh?"拼字與句子重組":"Spelling & sentence builder"}</h1>
  <p>{zh?"透過拼字與句子重組，練習常用單字與情境對話。":"Practice common words and everyday dialogues through spelling and sentence-building games."}</p></header>
  <div className="crew-english-game-tabs" role="group" aria-label={zh?"遊戲模式":"Game mode"}>
   <button className="btn secondary small" type="button" aria-pressed={mode==="spelling"} onClick={()=>restart("spelling")}>{zh?"單字拼字":"Spelling"}</button>
   <button className="btn secondary small" type="button" aria-pressed={mode==="sentence"} onClick={()=>restart("sentence")}>{zh?"句子重組":"Sentence builder"}</button>
  </div>
  <section className="crew-english-game-panel">
   {done?<div role="status"><h2>{zh?"本輪完成！":"Round complete!"}</h2><p>{zh?`答對 ${score} / ${bank.length} 題`:`${score} / ${bank.length} correct`}</p><button className="btn secondary" type="button" onClick={()=>restart()}>{zh?"再玩一次":"Play again"}</button></div>:<>
    <p className="meta">{index+1} / {bank.length}</p>
    <progress max={bank.length} value={index} aria-label={zh?"遊戲進度":"Game progress"}/>
    <h2>{spelling?(zh?"拼出正確的單字":"Spell the word"):(zh?"還原情境對話原句（含標點）":"Rebuild the exact dialogue sentence (including punctuation)")}</h2>
    <p>{spelling?spelling.hintZh:sentence?.chinese}</p>
    {spelling?<form onSubmit={e=>{e.preventDefault();submit()}}>
     <p lang="en" className="crew-english-game-scramble" aria-label={zh?"字母提示":"Letter clue"}>{scrambleWord(spelling.word,round).split("").join(" ")}</p>
     <label htmlFor="spelling-answer">{zh?"輸入英文拼字":"Type the English word"}</label>
     <input id="spelling-answer" type="text" value={typed} autoCapitalize="none" autoComplete="off" spellCheck={false} disabled={result!==null} onChange={e=>setTyped(e.target.value)}/>
     {result===null&&<button type="submit" className="btn" disabled={!typed.trim()}>{zh?"檢查答案":"Check answer"}</button>}
    </form>:sentence&&<div>
     <p className="meta">{zh?"依序點選下面的字詞；點已選的字可撤回。":"Tap words in order; tap a chosen word to undo."}</p>
     <div className="crew-english-game-chips" aria-label={zh?"組好的句子":"Your sentence"}>{selected.map(i=><button key={i} type="button" disabled={result!==null} onClick={()=>setSelected(v=>v.filter(x=>x!==i))}>{sentence.tokens[i]}</button>)}</div>
     <div className="crew-english-game-chips" aria-label={zh?"可選字詞":"Available words"}>{tiles.filter(t=>!selected.includes(t.index)).map(t=><button key={t.index} type="button" disabled={result!==null} onClick={()=>setSelected(v=>[...v,t.index])}>{t.token}</button>)}</div>
     {result===null&&<button className="btn" type="button" disabled={selected.length!==sentence.tokens.length} onClick={submit}>{zh?"檢查排列":"Check order"}</button>}
    </div>}
    {result!==null&&<div className="crew-learning-answer-feedback" role="status"><strong>{result?(zh?"答對！":"Correct!"):(zh?"再看看原句：":"Original answer: ")}</strong>
     <p lang="en">{target}</p><p>{translation}</p>
     <div className="crew-english-game-actions"><button type="button" className="btn secondary small" onClick={()=>{setReviewPaused(true);void play()}}>{zh?"朗讀原句":"Play answer"}</button><button type="button" className="btn secondary small" onClick={()=>{setReviewPaused(true);save()}}>{zh?"收藏複習":"Save for review"}</button>{(result===false||reviewPaused)&&<button type="button" className="btn" onClick={next}>{index===bank.length-1?(zh?"查看結果":"See result"):(zh?"下一題":"Next")}</button>}</div>
     {saveStatus&&<p role="status">{saveStatus}</p>}{speechError&&<p role="status">{zh?"裝置無法播放，仍可直接閱讀。":"Speech unavailable; you can still read."}</p>}
    </div>}
   </>}
  </section>
 </main>;
}
