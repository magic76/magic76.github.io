import {lazy,Suspense,useState} from "react";
import {KooloDuckBuddy} from "../components/KooloDuckBuddy";
import {freshTable,menu,reactions,serve} from "./duckDining";
import "./duckRestaurant.css";

const Practice=lazy(()=>import("./DuckSentences"));
const labels=[
  ["海邊餐廳","紙箱組句","點餐桌上的食物，再選動作","小鴨會怎麼做？","再做一次","換一桌","試試看，搖一搖再打開。"],
  ["Seaside café","Box practice","Tap a dish, then choose a verb","What should I do?","Again","Reset","Try shaking it before opening it."],
  ["海辺のカフェ","箱で英作文","食べ物を選んでから動詞を選ぼう","何をする？","もう一度","リセット","振ってから開けてみて。"],
  ["바닷가 카페","상자 문장 연습","음식을 고르고 동작을 선택하세요","뭘 할까요?","한 번 더","초기화","흔들고 열어 보세요."]
];
const effects:Record<string,string>={
  crunch:"✦",roll:"·",toss:"★",fire:"✦",sneeze:"✳",heat:"!",sip:"●",spill:"●",
  foam:"○",shake:"○",pop:"✦",fizz:"○",cake:"♥",slice:"✦",sniff:"♥",spray:"●",
  rocket:"★",cool:"❄",dream:"Z"
};

function Food({item}:{item:number}){
  return <span className="dr-food" aria-hidden="true" style={{backgroundPosition:(item%3)*50+"% "+Math.floor(item/3)*100+"%"}}/>;
}

export default function DuckRestaurant({locale}:{locale:string}){
  const lang=locale.startsWith("zh")?0:locale.startsWith("ja")?2:locale.startsWith("ko")?3:1;
  const [title,classic,prompt,choose,again,reset,tip]=labels[lang];
  const [practice,setPractice]=useState(false);
  const [table,setTable]=useState(freshTable);
  const [item,select]=useState(-1);
  const [verb,pick]=useState("");
  const dish=menu[item];
  const [fx,action,line]=reactions[table.served]??["","idle",""];
  const active=!!verb&&!!dish;
  const visible=active?fx:"";
  function clear(){
    select(-1);
    pick("");
    setTable(freshTable);
  }
  function act(word:string){
    pick(word);
    setTable(old=>serve(old,item,word));
  }
  return <section className="dr">
    <div className="dr-tabs">
      <button type="button" aria-pressed={!practice} onClick={()=>setPractice(false)}>{title}</button>
      <button type="button" aria-pressed={practice} onClick={()=>setPractice(true)}>{classic}</button>
    </div>
    {practice?<Suspense fallback={<p role="status">…</p>}><Practice locale={locale}/></Suspense>:<>
      <div className="dr-view" data-fx={visible}>
        <div className="dr-actor">
          <KooloDuckBuddy variant="badge" size={220} interactive={false} locale={locale}
            action={active?action:"idle"} actionNonce={table.turn}/>
        </div>
        <div className="dr-dishes">
          {menu.map(({food},i)=><button key={food} type="button" lang="en" aria-label={food} aria-pressed={i===item}
            onClick={()=>{select(i);pick("")}}>
            <Food item={i} key={i===item?table.turn:0}/>
            {i===3&&table.pressure>0&&<span className="dr-pressure">×{table.pressure}</span>}
          </button>)}
        </div>
        {active&&<div className="dr-scene" aria-hidden="true" key={table.turn}>
          <div className="dr-order" style={{left:10+20*item+"%"}}><Food item={item}/></div>
          {fx==="crunch"&&<div className="dr-core"><Food item={5}/></div>}
          {fx==="slice"&&<div className="dr-half"><Food item={4}/></div>}
          <div className="dr-effect"/>
          <div className="dr-burst">{Array.from({length:fx==="dream"?3:9},(_,i)=><i key={i} style={{
            rotate:(fx==="dream"?i*25:i*40)+"deg",animationDelay:0.38+(i%4)*(fx==="dream"?0.35:0.09)+"s"
          }}>{effects[fx]}</i>)}</div>
        </div>}
      </div>
      <div className="dr-quote" role="status">
        {active?<span lang="en" key={table.turn}>{line}</span>:dish?choose:prompt}
      </div>
      <div className="dr-sentence" lang="en">
        <strong>{verb||"…"}</strong> the <strong>{dish?.food||"…"}</strong>.
      </div>
      <div className="dr-options" data-menu={!dish}>
        {dish?dish.verbs.map(word=><button type="button" lang="en" key={word} aria-pressed={verb===word} onClick={()=>act(word)}>{word}</button>):
          menu.map(({food},i)=><button type="button" lang="en" key={food} onClick={()=>select(i)}>{food}</button>)}
      </div>
      <div className="dr-tools">
        <button type="button" onClick={clear}>{reset}</button>
        {active?<button type="button" onClick={()=>act(verb)}>{again} ↻</button>:item===3&&<small>{tip}</small>}
      </div>
    </>}
  </section>;
}
