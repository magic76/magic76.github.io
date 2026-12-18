export const GIFT_STORAGE_KEY="koolo-gifts";
export type GiftRarity="common"|"shiny"|"rare"|"legendary";
export type GiftCreature={id:string;nameKey:string;rarity:GiftRarity;face:string;limited?:boolean};
export const GIFT_CREATURES:GiftCreature[]=[
 {id:"mochi",nameKey:"creatures.mochi",rarity:"common",face:"◕‿◕"},{id:"pudding",nameKey:"creatures.pudding",rarity:"common",face:"•ᴗ•"},{id:"soda",nameKey:"creatures.soda",rarity:"common",face:"◉ᴗ◉"},{id:"toast",nameKey:"creatures.toast",rarity:"common",face:"ᵔᴥᵔ"},{id:"cloud",nameKey:"creatures.cloud",rarity:"common",face:"˶ᵔ ᵕ ᵔ˶"},
 {id:"mint",nameKey:"creatures.mint",rarity:"shiny",face:"✧ᴗ✧"},{id:"jelly",nameKey:"creatures.jelly",rarity:"shiny",face:"◕‿◕"},{id:"fox",nameKey:"creatures.fox",rarity:"shiny",face:"ᵔᴥᵔ"},
 {id:"moon-rabbit",nameKey:"creatures.moonRabbit",rarity:"rare",face:"◡̈"},{id:"comet-cat",nameKey:"creatures.cometCat",rarity:"rare",face:"ฅ^•ﻌ•^ฅ"},{id:"star-dragon",nameKey:"creatures.starDragon",rarity:"legendary",face:"𓆩✧𓆪"},{id:"first-light",nameKey:"creatures.firstLight",rarity:"shiny",face:"✦ᴗ✦",limited:true}
];
export type GiftBox={id:string;kind:"daily"|"milestone";createdAt:string;milestone?:2|7|30};
export type GiftState={collection:Record<string,string>;stars:number;relationshipDates:string[];milestones:(2|7|30)[];pending:GiftBox[];today:string;dailyBoxes:number;dailySeconds:number;lastDropDate:string};
export const emptyGiftState=(today=""):GiftState=>({collection:{},stars:0,relationshipDates:[],milestones:[],pending:[],today,dailyBoxes:0,dailySeconds:0,lastDropDate:""});
const validDate=(s:unknown):s is string=>typeof s==="string"&&/^\d{4}-\d\d-\d\d$/.test(s);
export function parseGiftState(raw:string|null,today=""):GiftState{
 if(!raw)return emptyGiftState(today);
 try{
  const value=JSON.parse(raw) as Partial<GiftState>;
  if(!value||typeof value!=="object"||!value.collection||typeof value.collection!=="object")return emptyGiftState(today);
  return {collection:Object.fromEntries(Object.entries(value.collection).filter(([id,date])=>GIFT_CREATURES.some(c=>c.id===id)&&validDate(date))),stars:Number.isFinite(value.stars)?Math.max(0,Math.floor(value.stars!)):0,relationshipDates:Array.isArray(value.relationshipDates)?[...new Set(value.relationshipDates.filter(validDate))].sort():[],milestones:Array.isArray(value.milestones)?[...new Set(value.milestones.filter((x):x is 2|7|30=>x===2||x===7||x===30))]:[],pending:Array.isArray(value.pending)?value.pending.filter((x):x is GiftBox=>!!x&&typeof x.id==="string"&&(x.kind==="daily"||x.kind==="milestone")&&validDate(x.createdAt)&&(x.kind!=="milestone"||x.milestone===2||x.milestone===7||x.milestone===30)):[],today:validDate(value.today)?value.today:today,dailyBoxes:Number.isFinite(value.dailyBoxes)?Math.min(2,Math.max(0,Math.floor(value.dailyBoxes!))):0,dailySeconds:Number.isFinite(value.dailySeconds)?Math.max(0,Math.floor(value.dailySeconds!)):0,lastDropDate:validDate(value.lastDropDate)?value.lastDropDate:""};
 }catch{return emptyGiftState(today)}
}
export function saveGiftState(state:GiftState){try{localStorage.setItem(GIFT_STORAGE_KEY,JSON.stringify(state))}catch{/* Private browsing or full storage: keep the call usable. */}}
export function getGiftState(today=localDate()){try{return parseGiftState(localStorage.getItem(GIFT_STORAGE_KEY),today)}catch{return emptyGiftState(today)}}
export function localDate(date=new Date()){const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,"0"),d=String(date.getDate()).padStart(2,"0");return `${y}-${m}-${d}`}
export function voiceExchange(turns:readonly {input?:string;output?:string}[]){return turns.some(turn=>Boolean(turn.input?.trim()&&turn.output?.trim()))}
export function completeGiftCall(state:GiftState,turns:readonly {input?:string;output?:string}[],durationMs:number,today=localDate(),id=()=>`${today}-${Math.random().toString(36).slice(2,9)}`){
 if(!voiceExchange(turns))return {state,added:[] as GiftBox[],milestone:undefined as 2|7|30|undefined,cameBack:false};
 const next:GiftState={...state,collection:{...state.collection},relationshipDates:[...state.relationshipDates],milestones:[...state.milestones],pending:[...state.pending],today:state.today===today?state.today:today,dailyBoxes:state.today===today?state.dailyBoxes:0,dailySeconds:state.today===today?state.dailySeconds:0};
 const previousDate=next.relationshipDates.at(-1),cameBack=Boolean(previousDate&&(Date.parse(today)-Date.parse(previousDate))>86400000);
 if(!next.relationshipDates.includes(today))next.relationshipDates.push(today);
 const eligible=next.relationshipDates.length>=30?30:next.relationshipDates.length>=7?7:next.relationshipDates.length>=2?2:undefined;
 let milestone:2|7|30|undefined;
 if(eligible&&!next.milestones.includes(eligible)){milestone=eligible;next.milestones.push(eligible);const box:GiftBox={id:id(),kind:"milestone",createdAt:today,milestone:eligible};next.pending.push(box);}
 const duration=Math.max(0,Number.isFinite(durationMs)?Math.floor(durationMs/1000):0),before=next.dailySeconds;
 next.dailySeconds+=duration;
 const dailyTarget=(next.dailyBoxes===0?1:0)+(before<600&&next.dailySeconds>=600?1:0);
 const count=Math.min(dailyTarget,2-next.dailyBoxes);
 const added:GiftBox[]=[];
 for(let i=0;i<count;i++){const box:GiftBox={id:id(),kind:"daily",createdAt:today};next.pending.push(box);added.push(box);}
 next.dailyBoxes+=count;
 if(count)next.lastDropDate=today;
 saveGiftState(next);
 return {state:next,added,milestone,cameBack};
}
export function rollGiftCreature(random=Math.random,kind:"daily"|"milestone"="daily"){
 if(kind==="milestone"&&random()<.12)return GIFT_CREATURES.find(c=>c.limited)!;
 const roll=random(),rarity:GiftRarity=kind==="daily"?(roll<.60?"common":roll<.85?"shiny":roll<.97?"rare":"legendary"):(roll<.74?"shiny":roll<.95?"rare":"legendary");
 const pool=GIFT_CREATURES.filter(c=>c.rarity===rarity&&!c.limited);
 return pool[Math.floor(random()*pool.length)]||GIFT_CREATURES[0];
}
export const STARS_BY_RARITY:Record<GiftRarity,number>={common:1,shiny:3,rare:8,legendary:25};
export function openGiftBox(state:GiftState,boxId:string,creature:GiftCreature,today=localDate()):GiftState{
 const box=state.pending.find(item=>item.id===boxId);if(!box)return state;
 const next:GiftState={...state,collection:{...state.collection},pending:state.pending.filter(item=>item.id!==boxId)};
 if(next.collection[creature.id])next.stars+=STARS_BY_RARITY[creature.rarity];else next.collection[creature.id]=today;
 saveGiftState(next);return next;
}
export function evidencePraise(sentence:string,dayCount:number){return sentence.trim()?{kind:"quote" as const,text:sentence.trim()}:{kind:"days" as const,days:dayCount};}
