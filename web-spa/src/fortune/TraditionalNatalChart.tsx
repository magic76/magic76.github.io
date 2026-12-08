import {useEffect,useRef} from "react";
import {traditionalNatalChart} from "../../../assets/js/fortune-book-visuals.js";

// Same SVG renderer as the paid book and printable PDF.
export function TraditionalNatalChart({mode,facts,locale}:{mode:"bazi"|"vedic";facts:unknown;locale:string}){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const node=ref.current;
  if(!node)return;
  const chart=traditionalNatalChart(document,mode,facts,locale);
  node.replaceChildren(...(chart?[chart]:[]));
  return()=>node.replaceChildren();
 },[mode,facts,locale]);
 return <div ref={ref}/>;
}
