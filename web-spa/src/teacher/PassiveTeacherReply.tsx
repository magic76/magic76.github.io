import {WordRevealText} from "../live/WordRevealText";
import type {BoardCard} from "./boardProtocol";
import {cardKindName} from "./TeachingCard";

import {useState,type ReactNode} from "react";
import type {ReplyBlock} from "./liveReplyLayout";
import {formatCaptionMarkdown} from "../live/CaptionMarkdown";
function ExerciseBlock({block,english,answer,onAnswer}:{block:ReplyBlock;english:boolean;answer?:string;onAnswer?:(value:string)=>boolean}){
 const [draft,setDraft]=useState("");
 const disabled=!onAnswer||answer!==undefined;
 return <div className="teacher-reply-exercise" data-kind={block.kind}>
  <strong>{block.parts[0]}</strong>
  {block.kind==="quiz"?<div className="teacher-reply-options">{block.parts.slice(1).map((option,i)=><button type="button" key={i} disabled={disabled} aria-pressed={answer===option} onClick={()=>onAnswer?.(option)}>{option}</button>)}</div>:<form onSubmit={e=>{e.preventDefault();if(!disabled&&draft.trim())onAnswer?.(draft.trim())}}>
   <input aria-label={english?"Your answer":"你的答案"} placeholder={english?"Your answer":"你的答案"} maxLength={240} value={answer??draft} disabled={disabled} onChange={e=>setDraft(e.target.value)}/>
   <button type="submit" disabled={disabled||!draft.trim()}>{english?"Submit":"送出"}</button>
  </form>}
  {answer!==undefined&&<small role="status">{english?"Answer submitted":"已送出答案"}</small>}
 </div>;
}
function SemanticCaptionBlock({block,english,answer,onAnswer}:{block:ReplyBlock;english:boolean;answer?:string;onAnswer?:(value:string)=>boolean}){
 const {parts}=block,kind=block.kind==="correction"?"usage":block.kind;
 if(kind==="quiz"||kind==="fill_blank")return <ExerciseBlock block={block} english={english} answer={answer} onAnswer={onAnswer}/>;
 if(kind==="sentence_parts"||kind==="pronunciation"||kind==="word_tree"||kind==="usage"||kind==="timeline"){
  const rows=Array.from({length:parts.length/2},(_,i)=>parts.slice(i*2,i*2+2));
  return <>{kind==="usage"&&<h4>{english?"Usage comparison":"用法對照"}</h4>}<dl className={"teacher-semantic-pairs teacher-semantic-"+kind} data-kind={kind}>{rows.map(([term,note],i)=><div key={i}><dt>{term}</dt><dd>{note}</dd></div>)}</dl></>;
 }
 if(kind==="heading")return <h4>{parts[0]}</h4>;
 if(kind==="quote")return <blockquote>{parts[0]}</blockquote>;
 if(kind==="formula")return <div className="teacher-semantic-formula">{parts[0]}</div>;
 if(kind==="list"||kind==="steps"){
  const Tag=kind==="steps"?"ol":"ul";
  return <Tag>{parts.map((p,i)=><li key={i}>{p}</li>)}</Tag>
 }
 if(kind==="table"||kind==="dialogue"){
  const columns=block.columns||2,rows=Array.from({length:parts.length/columns},(_,i)=>parts.slice(i*columns,(i+1)*columns));
  return kind==="table"?<div className="teacher-semantic-table-wrap"><table><tbody>{rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>:<dl className="teacher-semantic-dialogue">{rows.map((row,i)=><div key={i}><dt>{row[0]}</dt><dd>{row[1]}</dd></div>)}</dl>;
 }
 return <p>{parts[0]}</p>;
}
export function LiveReplyLayout({blocks,english=true,answer,onAnswer}:{blocks:ReadonlyArray<ReplyBlock>;english?:boolean;answer?:string;onAnswer?:(value:string)=>boolean}){
 return <div className="teacher-live-caption teacher-native-reply" data-caption-layout="structured" data-visual-source="live-tool">{blocks.map((block,i)=><SemanticCaptionBlock key={i} block={block} english={english} answer={answer} onAnswer={onAnswer}/>)}</div>;
}
export function LiveCaptionText({text,language,structured=false,completed=false,english=true,renderText}:{text:string;language:string;structured?:boolean;completed?:boolean;english?:boolean;renderText?:(text:string)=>ReactNode}){
 if(structured&&completed)return <div className="teacher-reply-transcript" data-caption-layout="text"><small>{english?"Spoken transcript":"語音原文"}</small>{formatCaptionMarkdown(text,language,renderText)||<p lang={language}>{renderText?renderText(text):text}</p>}</div>;
 return <div className={"teacher-live-caption"+(structured?" teacher-live-spoken":"")} lang={language} data-caption-layout="text">{formatCaptionMarkdown(text,language,renderText)||<p>{renderText?renderText(text):structured||completed?text:<WordRevealText text={text} language={language}/>}</p>}</div>;
}
/** Display-only content. No clickable cards, quiz answers, lesson controls or
 * audio requests; the existing Live voice session owns conversation. */
export function PassiveTeachingMaterial({card,english,focus=-1}:{card:BoardCard;english:boolean;focus?:number}){
 return <article className="teacher-passive-material" data-kind={card.type}>
  <header><small>{cardKindName(card.type,english)}</small><h3>{card.title}</h3></header>
  {card.body&&<p className="teacher-passive-body">{card.body}</p>}
  {card.pairs.length>0&&<dl>{card.pairs.map((pair,i)=><div className={"teacher-passive-row"+(focus===i?" is-highlighted":"")} key={i}><dt>{pair.source}{pair.pronunciation&&<small>{pair.pronunciation}</small>}</dt><dd>{pair.target}</dd></div>)}</dl>}
  {card.points.length>0&&<ol>{card.points.map((point,i)=><li className={"teacher-passive-point"+(focus===i?" is-highlighted":"")} key={i}><strong>{point.label}</strong><p>{point.note}</p></li>)}</ol>}
  {card.questions.map((question,i)=><div className="teacher-passive-question" key={i}><strong>{question.question}</strong><ol type="A">{question.options.map((option,j)=><li key={j}>{option}</li>)}</ol></div>)}
  {card.speaking&&<p>{card.speaking.prompt}</p>}
 </article>
}
