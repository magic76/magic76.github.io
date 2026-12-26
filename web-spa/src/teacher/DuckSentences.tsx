import {useState} from "react";
import {DuckStage} from "./PictureEnglishDuckTheater";
import type {TheaterScene} from "./duckTheaterScenes";
import {interpret,places,rounds,sentence} from "./duckSentenceGrammar";
import "./duckSentences.css";

const stage:TheaterScene={
  titleEn:"Duck sentences",titleZh:"小鴨組句",prop:"box",
  beats:places.flatMap(([label,pose])=>[false,true].map(sleep=>({
    id:label+sleep,label,pose,duckAction:sleep?"sleep" as const:"idle" as const
  })))
};
const ready={id:"ready",label:"",pose:"out_of_box",duckAction:"point"} as const;
const modes=["act","describe","free"] as const;
type Mode=typeof modes[number];
const copy=[
  ["指揮小鴨","看圖組句","自由玩","小鴨在哪裡？正在做什麼？","組一句話，讓小鴨演給你看","點字卡組句，再點一次移除","清空","演出","檢查","下一題","全部完成！再玩一次","提示","再看看語序","答對了！","你的句子","再試試"],
  ["Direct","Describe","Free play","Where is the duck and what is it doing?","Give the duck a command","Tap words to add or remove them","Clear","Act it out","Check","Next","All done! Play again","Hint","Check the word order","Correct!","Your sentence","Try again"],
  ["指示する","絵を説明","自由に遊ぶ","アヒルはどこ？寝ている？","アヒルに指示しよう","単語をタップして追加・削除","消す","実行","確認","次へ","クリア！もう一度","ヒント","語順を見直そう","正解！","あなたの文","もう一度"],
  ["명령하기","그림 설명","자유 놀이","오리는 어디 있나요? 자고 있나요?","오리에게 명령해 보세요","낱말을 눌러 추가하거나 빼세요","지우기","실행","확인","다음","완료! 다시 하기","힌트","어순을 확인하세요","정답!","내 문장","다시 시도"]
];

export default function DuckSentences({locale}:{locale:string}){
  const lang=locale.startsWith("zh")?0:locale.startsWith("ja")?2:locale.startsWith("ko")?3:1;
  const [direct,describe,play,question,freePrompt,tap,clear,run,check,next,finish,hint,order,correct,yours,retry]=copy[lang];
  const [mode,setMode]=useState<Mode>("act");
  const [index,setIndex]=useState(0);
  const [words,setWords]=useState<string[]>([]);
  const [checked,setChecked]=useState(false);
  const [showHint,setShowHint]=useState(false);
  const reverse=mode==="describe",free=mode==="free";
  const [target,asleep]=rounds[index];
  const answer=sentence(target,asleep,reverse);
  const result=checked?interpret(words,reverse):null;
  const won=!free&&result?.place===target&&result.sleep===asleep;
  const beat=reverse?stage.beats[2*target+Number(asleep)]:result?stage.beats[2*result.place+Number(result.sleep)]:ready;
  const bank=reverse?["box","sleeping","standing","the","is","The duck"]:["box","Sleep","the","Stand"];
  bank.splice(1,0,...[3,0,4,2,1].map(i=>places[(i+index)%places.length][0]));
  function meaning(i:number,sleep:boolean){
    const [word,,zh,ja,ko]=places[i];
    return [
      "讓小鴨"+(sleep?"在箱子"+zh+"睡覺":"站在箱子"+zh),
      "The duck should "+(sleep?"sleep":"stand")+" "+word+" the box.",
      "箱"+ja+"で"+(sleep?"寝て":"立って"),
      "상자 "+ko+"에서 "+(sleep?"자세요":"서세요")
    ][lang];
  }
  function edit(value:string[]){
    setWords(value);
    setChecked(false);
    setShowHint(false);
  }
  const cue=reverse?question:free?freePrompt:meaning(target,asleep);
  const grammar=reverse?"The duck + is + standing / sleeping + … + the box":"Stand / Sleep + … + the box";
  return <section className="duck-words">
    <div className="dw-modes">{modes.map((item,i)=><button key={item} type="button" aria-pressed={mode===item}
      onClick={()=>{setMode(item);setIndex(0);edit([])}}>{[direct,describe,play][i]}</button>)}</div>
    <h2 aria-live="polite">{!free&&<small>{index+1} / {rounds.length}</small>}{cue}</h2>
    <div role="img" aria-label={reverse?meaning(target,asleep):result?meaning(result.place,result.sleep):cue}>
      <DuckStage scene={stage} beat={beat}/>
    </div>
    <div className="dw-line" aria-label={yours}>
      {!words.length&&<span>{tap}</span>}
      {words.map((word,i)=><button key={word} type="button" lang="en" onClick={()=>edit(words.filter((_,j)=>j!==i))}>{word}</button>)}
      {!!words.length&&"."}
    </div>
    <div className="dw-bank">{bank.map(word=><button key={word} type="button" lang="en" disabled={words.includes(word)}
      onClick={()=>edit([...words,word])}>{word}</button>)}</div>
    <div className="dw-note" role="status">
      {checked&&(!result?order:won?correct:free?meaning(result.place,result.sleep):
        yours+" · "+meaning(result.place,result.sleep)+" · "+retry)}
      {(showHint||(checked&&!result))&&<div lang="en">{showHint&&!free?answer.join(" ")+".":grammar}</div>}
    </div>
    <div className="dw-actions">
      <button type="button" disabled={!words.length} onClick={()=>edit([])}>{clear}</button>
      <button type="button" aria-pressed={showHint} onClick={()=>setShowHint(!showHint)}>{hint}</button>
      {won?<button type="button" onClick={()=>{edit([]);setIndex((index+1)%rounds.length)}}>{index===rounds.length-1?finish:next}</button>:
        <button type="button" disabled={!words.length} onClick={()=>setChecked(true)}>{reverse?check:run}</button>}
    </div>
  </section>;
}
