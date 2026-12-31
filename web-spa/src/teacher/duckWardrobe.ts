import {useCallback,useEffect,useState} from "react";

export type DuckOutfitId="star"|"berry"|"matcha"|"sunny"|"sakura";

export interface DuckOutfitOption{
  id:DuckOutfitId;
  emoji:string;
  swatch:string;
  charmUrl:string;
  labelZh:string;
  labelEn:string;
  labelJa:string;
  labelKo:string;
}

export const DUCK_OUTFITS:readonly DuckOutfitOption[]=[
  {
    id:"star",
    emoji:"⭐",
    swatch:"#35538a",
    charmUrl:"/images/duck-rig/star.webp",
    labelZh:"星空",
    labelEn:"Starry",
    labelJa:"星空",
    labelKo:"별빛",
  },
  {
    id:"berry",
    emoji:"🍓",
    swatch:"#a85b79",
    charmUrl:"/images/duck-rig/charm_berry.webp",
    labelZh:"莓果",
    labelEn:"Berry",
    labelJa:"ベリー",
    labelKo:"베리",
  },
  {
    id:"matcha",
    emoji:"🍵",
    swatch:"#5d8a66",
    charmUrl:"/images/duck-rig/charm_leaf.webp",
    labelZh:"抹茶",
    labelEn:"Matcha",
    labelJa:"抹茶",
    labelKo:"말차",
  },
  {
    id:"sunny",
    emoji:"👑",
    swatch:"#d98a3c",
    charmUrl:"/images/duck-rig/charm_crown.webp",
    labelZh:"蜂蜜",
    labelEn:"Honey",
    labelJa:"はちみつ",
    labelKo:"허니",
  },
  {
    id:"sakura",
    emoji:"🌸",
    swatch:"#d87e9a",
    charmUrl:"/images/duck-rig/charm_sakura.webp",
    labelZh:"櫻花",
    labelEn:"Sakura",
    labelJa:"さくら",
    labelKo:"벚꽃",
  },
] as const;

const STORAGE_KEY="koolo_duck_outfit_v1";
const SYNC_EVENT="koolo-duck-outfit-change";
const VALID_OUTFITS=new Set<string>(DUCK_OUTFITS.map(o=>o.id));

export function isDuckOutfitId(value:unknown):value is DuckOutfitId{
  return typeof value==="string"&&VALID_OUTFITS.has(value);
}

export function loadDuckOutfit():DuckOutfitId{
  if(typeof window==="undefined")return "star";
  try{
    const param=new URLSearchParams(window.location.search).get("outfit");
    if(isDuckOutfitId(param))return param;
    const saved=window.localStorage.getItem(STORAGE_KEY);
    if(isDuckOutfitId(saved))return saved;
  }catch{
    /* Storage may be blocked in private contexts. */
  }
  return "star";
}

export function saveDuckOutfit(outfit:DuckOutfitId):void{
  if(typeof window==="undefined")return;
  try{
    window.localStorage.setItem(STORAGE_KEY,outfit);
  }catch{
    /* Ignore storage quota or privacy restrictions. */
  }
  window.dispatchEvent(new CustomEvent<DuckOutfitId>(SYNC_EVENT,{detail:outfit}));
}

export function useDuckOutfit():readonly [DuckOutfitId,(next:DuckOutfitId)=>void]{
  const [outfit,setOutfitState]=useState<DuckOutfitId>(()=>loadDuckOutfit());

  useEffect(()=>{
    const onSync=(event:Event)=>{
      const detail=(event as CustomEvent<unknown>).detail;
      if(isDuckOutfitId(detail))setOutfitState(detail);
    };
    window.addEventListener(SYNC_EVENT,onSync);
    return()=>window.removeEventListener(SYNC_EVENT,onSync);
  },[]);

  const setOutfit=useCallback((next:DuckOutfitId)=>{
    setOutfitState(next);
    saveDuckOutfit(next);
  },[]);

  return [outfit,setOutfit] as const;
}
