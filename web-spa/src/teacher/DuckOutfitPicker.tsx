import {useState} from "react";
import {DUCK_OUTFITS,type DuckOutfitId,type DuckOutfitOption} from "./duckWardrobe";

interface DuckOutfitPickerProps{
  outfit:DuckOutfitId;
  onChange:(next:DuckOutfitId)=>void;
  locale?:string;
  compact?:boolean;
}

function outfitLabel(option:DuckOutfitOption,locale:string):string{
  if(locale.startsWith("ja"))return option.labelJa;
  if(locale.startsWith("ko"))return option.labelKo;
  if(locale.startsWith("en"))return option.labelEn;
  return option.labelZh;
}

export function DuckOutfitPicker({outfit,onChange,locale="zh",compact=false}:DuckOutfitPickerProps){
  const [open,setOpen]=useState(false);
  const current=DUCK_OUTFITS.find(item=>item.id===outfit)??DUCK_OUTFITS[0];
  const triggerLabel=locale.startsWith("ja")?"着替え":locale.startsWith("ko")?"옷 갈아입기":locale.startsWith("en")?"Outfit":"換造型";

  return <div style={{position:"relative",display:"inline-flex",alignItems:"center"}}>
    <button
      type="button"
      aria-label={`${triggerLabel}: ${outfitLabel(current,locale)}`}
      aria-expanded={open}
      onClick={()=>setOpen(v=>!v)}
      style={{
        display:"inline-flex",
        alignItems:"center",
        gap:4,
        padding:compact?"4px 9px":"6px 11px",
        borderRadius:999,
        border:"1.5px solid rgba(97,48,34,0.22)",
        background:"#fffaf0",
        color:"#4c2f24",
        fontSize:compact?12:13,
        fontWeight:700,
        cursor:"pointer",
        lineHeight:1.2,
      }}
    >
      <span aria-hidden="true">{current.emoji}</span>
      <span>{triggerLabel}</span>
    </button>
    {open&&<div
      role="group"
      aria-label={triggerLabel}
      style={{
        position:"absolute",
        top:"calc(100% + 6px)",
        right:0,
        zIndex:40,
        display:"flex",
        gap:6,
        padding:"6px 8px",
        borderRadius:14,
        background:"#fffcf5",
        border:"1.5px solid rgba(97,48,34,0.2)",
        boxShadow:"0 8px 24px rgba(54,38,24,0.18)",
        whiteSpace:"nowrap",
      }}
    >
      {DUCK_OUTFITS.map(item=>{
        const selected=item.id===outfit;
        return <button
          key={item.id}
          type="button"
          aria-pressed={selected}
          title={outfitLabel(item,locale)}
          onClick={()=>{onChange(item.id);setOpen(false)}}
          style={{
            display:"inline-flex",
            flexDirection:"column",
            alignItems:"center",
            gap:2,
            padding:"4px 6px",
            borderRadius:10,
            border:selected?`2px solid ${item.swatch}`:"1.5px solid transparent",
            background:selected?"#f4ead5":"transparent",
            color:"#4c2f24",
            fontSize:11,
            fontWeight:selected?800:600,
            cursor:"pointer",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width:22,
              height:22,
              borderRadius:"50%",
              background:item.swatch,
              display:"grid",
              placeItems:"center",
              fontSize:12,
              boxShadow:"inset 0 1px 2px rgba(255,255,255,0.4)",
            }}
          >{item.emoji}</span>
          <span>{outfitLabel(item,locale)}</span>
        </button>;
      })}
    </div>}
  </div>;
}
