import {useState} from "react";
import "./tactileStudy.css";

const kana=[["あ","a"],["い","i"],["う","u"],["え","e"],["お","o"]] as const;
const order=[2,0,4,1,3] as const;
type Props={locale:string;activeId:string|null;toggle:(id:string,text:string)=>Promise<void>};

export function KanaTouchChallenge({locale,activeId,toggle}:Props){
 const zh=locale.startsWith("zh"),ja=locale.startsWith("ja");
 const copy=(z:string,j:string,e:string)=>zh?z:ja?j:e;
 const [revealed,setRevealed]=useState<number[]>([]),[step,setStep]=useState(-1),[wrong,setWrong]=useState<number|null>(null),[correct,setCorrect]=useState(false);
 const target=step>=0&&step<order.length?order[step]:null;
 const done=step===order.length;
 function reveal(i:number){
  setRevealed(previous=>previous.includes(i)?previous:[...previous,i]);
  void toggle("touch-kana-"+i,kana[i][0]);
 }
 function choose(i:number){
  if(target===null||correct)return;
  if(i!==target){setWrong(i);return}
  setWrong(null);setCorrect(true);
  void toggle("touch-answer-"+step,kana[i][0]);
 }
 function next(){
  if(!correct)return;
  setCorrect(false);setWrong(null);setStep(previous=>previous+1);
 }
 function restart(){setRevealed([]);setStep(-1);setWrong(null);setCorrect(false)}
 return <section className="crew-tactile-study crew-kana-touch" aria-label={copy("假名互動挑戰","仮名チャレンジ","Kana touch challenge")}>
  <div className="crew-self-study-heading"><h2>{copy("點一下，認識五個假名","タップして五つの仮名を覚えよう","Tap to discover five kana")}</h2><span className="meta">{step<0?revealed.length:Math.min(step+(correct?1:0),order.length)} / 5</span></div>
  <progress className="crew-tactile-progress" max={5} value={step<0?revealed.length:Math.min(step+(correct?1:0),order.length)} aria-label={copy("挑戰進度","進捗","Challenge progress")}/>
  {step<0?<><p>{copy("每張都可以點，揭開讀音並聽示範。","カードをタップして読み方と音を確認。","Tap each card to reveal and hear its reading.")}</p>
   <div className="crew-kana-touch-grid" role="group" aria-label={copy("假名卡片","仮名カード","Kana cards")}>{kana.map(([symbol,reading],i)=><button key={symbol} type="button" className="crew-tactile-tile crew-kana-touch-tile" data-revealed={revealed.includes(i)} aria-pressed={revealed.includes(i)} aria-label={revealed.includes(i)?symbol+" · "+reading:symbol} onClick={()=>reveal(i)}><span lang="ja">{symbol}</span><small>{revealed.includes(i)?reading: "?"}</small>{activeId==="touch-kana-"+i&&<span className="crew-kana-touch-playing" aria-hidden="true">♪</span>}</button>)}</div>
   <button type="button" className="btn primary crew-tactile-next" disabled={revealed.length!==kana.length} onClick={()=>setStep(0)}>{copy("開始辨識挑戰","読み方チャレンジ","Start recognition challenge")}</button>
  </>:done?<div className="crew-tactile-feedback" data-correct="true" role="status"><strong>{copy("五個假名都配對成功！","五つの仮名を正しく選べました！","All five kana matched!")}</strong><p>{copy("接著聽下面的例句，或再挑戰一次。","例文を聞くか、もう一度挑戦しましょう。","Listen to the examples below or try again.")}</p><button type="button" className="btn secondary" onClick={restart}>{copy("再玩一次","もう一度","Play again")}</button></div>:target!==null&&<>
   <p>{copy("哪一個假名是這個讀音？","この読み方の仮名はどれ？","Which kana has this reading?")}</p>
   <div className="crew-kana-touch-prompt"><strong>{kana[target][1]}</strong><button type="button" className="btn secondary small" onClick={()=>void toggle("touch-prompt-"+step,kana[target][0])}>{activeId==="touch-prompt-"+step?copy("停止","停止","Stop"):copy("聽提示","音を聞く","Hear clue")}</button></div>
   <div className="crew-kana-touch-grid" role="group" aria-label={copy("選擇假名","仮名を選択","Choose kana")}>{kana.map(([symbol],i)=><button key={symbol} type="button" className="crew-tactile-tile crew-kana-touch-tile" data-correct={correct&&i===target} data-wrong={wrong===i} disabled={correct} onClick={()=>choose(i)}><span lang="ja">{symbol}</span></button>)}</div>
   <div className="crew-kana-touch-result" role="status">{correct?copy("答對了！ "+kana[target][0]+" = "+kana[target][1],"正解！ "+kana[target][0]+" = "+kana[target][1],"Correct! "+kana[target][0]+" = "+kana[target][1]):wrong!==null?copy("再試一次，可以先聽提示。","もう一度。音のヒントも聞けます。","Try again, or listen to the clue."):""}</div>
   <button type="button" className="btn primary crew-tactile-next" disabled={!correct} onClick={next}>{step===order.length-1?copy("完成挑戰","完了","Finish challenge"):copy("下一個","次へ","Next kana")}</button>
  </>}
 </section>;
}
