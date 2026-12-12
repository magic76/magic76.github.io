import {Arrow} from "../components/Arrow";
import {useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {loadScript} from "../lib/runtime";
import {trackUsageEvent} from "../analytics/usage";
import {GamePanel} from "./GamePanel";
import {GameEndCard} from "./GameEndCard";
import "./games.css";
const coordinate=(point:{x:number;y:number})=>String.fromCharCode(65+point.x)+(point.y+1);
export function FriendGomokuPage(){
 const {t,i18n}=useTranslation("home"),english=!i18n.resolvedLanguage?.startsWith("zh");
 const computer=english?"Computer":"電腦";
 const [revision,setRevision]=useState(0),[loading,setLoading]=useState(true),[thinking,setThinking]=useState(false),[engineError,setEngineError]=useState(""),[lastEvent,setLastEvent]=useState("");
 const engineRef=useRef<GomokuEngine|null>(null),firstMoveRef=useRef(false),completedRef=useRef(false),epochRef=useRef(0);
 useEffect(()=>{
  trackUsageEvent("game_open","gomoku");let active=true;
  loadScript("/games/gomoku-engine.js").then(()=>{
   if(!active)return;if(!window.GomokuEngine)throw Error("engine unavailable");
   const next=new window.GomokuEngine(15);next.reset();engineRef.current=next;setRevision(n=>n+1);setLoading(false);
  }).catch(()=>{if(active){setLoading(false);setEngineError(english?"Could not load the board. Refresh to retry.":"棋盤載入失敗，請重新整理。")}});
  return()=>{active=false;epochRef.current+=1};
 },[english]);
 const engine=engineRef.current,gameStarted=Boolean(engine),board=engine?.board;
 const winning=new Set((engine?.winningLine||[]).map(point=>point.y*15+point.x));
 useEffect(()=>{
  if(engine?.winner&&!completedRef.current){completedRef.current=true;trackUsageEvent("game_completed","gomoku")}
 },[revision,engine?.winner]);
 const playAt=(x:number,y:number)=>{
  const current=engineRef.current;
  if(!current||current.turn!=="black"||current.winner||!current.makeMove(x,y))return;
  if(!firstMoveRef.current){firstMoveRef.current=true;trackUsageEvent("game_started","gomoku")}
  setRevision(n=>n+1);
 };
 const newGame=()=>{
  epochRef.current+=1;engineRef.current?.reset();firstMoveRef.current=false;completedRef.current=false;
  setThinking(false);setLastEvent("");setRevision(n=>n+1);
 };
 useEffect(()=>{
  const current=engineRef.current;
  if(!current||current.turn!=="white"||current.winner)return;
  const epoch=epochRef.current;setThinking(true);
  const timer=window.setTimeout(()=>{
   if(epochRef.current!==epoch||engineRef.current!==current||current.turn!=="white"||current.winner)return;
   const move=current.getAIMove("white");
   if(current.makeMove(move.x,move.y)){setLastEvent(computer+" · "+coordinate(move));setRevision(n=>n+1)}
   setThinking(false);
  },420);
  return()=>window.clearTimeout(timer);
 },[revision,computer]);
 useEffect(()=>{document.body.className="teacher-theme";return()=>{document.body.className=""}},[]);
 const lastCoordinate=engine?.lastMove?coordinate(engine.lastMove):null;
 const turnLabel=engine?.winner?engine.winner==="draw"?(english?"Draw":"平手"):engine.winner==="black"?(english?"You win":"你贏了"):(english?"Computer wins":"電腦贏了"):thinking?(english?"Computer is thinking…":"電腦正在下棋…"):engine?.turn==="black"?(english?"Your turn":"輪到你下棋"):(english?"Computer's turn":"輪到電腦");
  return <div className="friend-gomoku-page">
    <header className={`friend-gomoku-heading${gameStarted?" is-playing":""}`}>
      <Link to="/games" className="friend-gomoku-back"><Arrow direction="left"/> <span>{t("playHub.allGames")}</span></Link>
      <span className="friend-gomoku-kicker">{t("playHub.gomoku.eyebrow")}</span>
      <h1>{english?"Gomoku":"五子棋"}</h1>
      {!gameStarted?<p>{loading?(english?"Preparing your board…":"正在準備棋盤…"):t("playHub.gomoku.intro")}</p>:null}
    </header>

    {engineError?<p role="alert" className="friend-gomoku-error">{engineError}</p>:null}

    {gameStarted&&engine&&board?<section className="friend-gomoku-play" aria-label={english?"Gomoku game":"五子棋對局"}>
      <div className="friend-gomoku-status"><div role="status" aria-live="polite"><strong>{turnLabel}</strong></div><div className="friend-gomoku-actions"><button type="button" className="friend-gomoku-reset" onClick={()=>{if(window.confirm(english?"Start a new game? Current moves will be cleared.":"重新開始？本局棋步將清除。"))newGame()}}>{english?"New game":"重新開局"}</button><GamePanel title={english?"How to play":"五子棋規則"} label={english?"Rules":"玩法"} variant="modal">
 <p>{english?"Place five black stones in a row horizontally, vertically, or diagonally to win. The computer plays white.":"你執黑棋、電腦執白棋，先連成橫向、縱向或斜向五顆棋子的一方獲勝。"}</p>
 </GamePanel></div></div>
      <div className="friend-gomoku-coordinate-shell" role="group" aria-label={english?"Gomoku board with coordinates":"附有座標標示的五子棋棋盤"}>
        <div className="friend-gomoku-axis-top" aria-hidden="true">
          {Array.from({length:15},(_,x)=><span key={x} className={`friend-gomoku-axis-label${engine.lastMove?.x===x?" is-last":""}`}>{String.fromCharCode(65+x)}</span>)}
        </div>
        <div className="friend-gomoku-axis-left" aria-hidden="true">
          {Array.from({length:15},(_,y)=><span key={y} className={`friend-gomoku-axis-label${engine.lastMove?.y===y?" is-last":""}`}>{y+1}</span>)}
        </div>
        <div className="friend-gomoku-board" role="grid" aria-label={english?"15 by 15 Gomoku board. Columns A through O from left to right; rows 1 through 15 from top to bottom.":"15 乘 15 五子棋棋盤，橫向 A 到 O，縱向由上至下 1 到 15。"}>
        <svg className="friend-gomoku-grid-lines" viewBox="0 0 15 15" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          {Array.from({length:15},(_,index)=><g key={index}><line x1="0.5" x2="14.5" y1={index+0.5} y2={index+0.5}/><line y1="0.5" y2="14.5" x1={index+0.5} x2={index+0.5}/></g>)}
          {[3,7,11].flatMap(y=>[3,7,11].map(x=><circle key={`${x}-${y}`} cx={x+0.5} cy={y+0.5} r="0.1"/>))}
        </svg>
        {board.flatMap((row,y)=>row.map((cell,x)=>{
          const index=y*15+x;const move=engine.lastMove?.x===x&&engine.lastMove?.y===y;
          return <button key={index} type="button" role="gridcell" className="friend-gomoku-cell" data-coordinate={coordinate({x,y})} aria-label={`${String.fromCharCode(65+x)}${y+1}${cell?`, ${cell}`:""}`} disabled={Boolean(cell)||thinking||engine.turn!=="black"||Boolean(engine.winner)} onClick={()=>playAt(x,y)}>
            {cell?<span className={`friend-gomoku-stone ${cell}${move?" last":""}${winning.has(index)?" winning":""}`}/>:null}
          </button>;
        }))}
        </div>
      </div>
      <p className="friend-gomoku-coordinate-hint">
        <span>{english?"Letters A–O → columns · Numbers 1–15 ↓ rows":"字母 A–O → 欄位 · 數字 1–15 ↓ 列數"}</span>
        {lastCoordinate?<strong>{english?"Last move":"上一手"}：{lastCoordinate}</strong>:null}
      </p>
      {engine.winner?<GameEndCard game="gomoku" result={engine.winner==="draw"?"draw":engine.winner==="black"?"win":"lose"} moves={engine.moveHistory.length} friendName={computer} onRematch={newGame}/>:null}
      
      {lastEvent?<p className="friend-gomoku-last-event" aria-live="polite">{lastEvent}</p>:null}
    </section>:null}
  </div>;
}
