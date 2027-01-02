import type {ReactNode} from "react";

function boldText(text:string,renderText:(text:string)=>ReactNode):ReactNode{
 return text.split(/(\*\*[^*\n]+\*\*)/g).map((part,index)=>part.startsWith("**")&&part.endsWith("**")&&part.length>4?<strong key={index}>{renderText(part.slice(2,-2))}</strong>:renderText(part));
}

// Intentionally small, text-only Markdown subset. React escapes all model text;
// no raw HTML, links, images or interactive components are interpreted.
export function formatCaptionMarkdown(text:string,language:string,renderText:(text:string)=>ReactNode=value=>value):ReactNode{
 if(!/\*\*[^*\n]+\*\*|^\s*(?:#{1,6}\s+|[-*+]\s+|\d+\.\s+)/m.test(text))return null;
 const lines=text.split(/\r?\n/),blocks:ReactNode[]=[];
 for(let i=0;i<lines.length;){
  const line=lines[i],key=i;
  if(!line.trim()){i++;continue}
  const heading=line.match(/^\s*#{1,6}\s+(.+)$/);
  if(heading){blocks.push(<h4 key={key}>{boldText(heading[1],renderText)}</h4>);i++;continue}
  const ordered=/^\s*\d+\.\s+/.test(line),pattern=ordered?/^\s*\d+\.\s+(.+)$/:/^\s*[-*+]\s+(.+)$/;
  if(pattern.test(line)){
   const items:ReactNode[]=[];
   while(i<lines.length){const match=lines[i].match(pattern);if(!match)break;items.push(<li key={i}>{boldText(match[1],renderText)}</li>);i++}
   blocks.push(ordered?<ol key={key}>{items}</ol>:<ul key={key}>{items}</ul>);continue;
  }
  blocks.push(<p key={key}>{boldText(line,renderText)}</p>);i++;
 }
 return <div className="live-caption-markdown" lang={language}>{blocks}</div>;
}
