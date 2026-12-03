// Web-only, ephemeral scene protocol. Model output is data, never markup or code.
export const CANVAS_TOOL="update_friend_canvas";
export const KINDS=["person","cat","house","tree","car","coffee","cloud","sun","desk","book","heart","star","phone","bag","circle","square","line","label"];
export const COLORS=["rose","blue","mint","gold","purple","ink","white"];
export const MOTIONS=["none","bounce","wiggle","pop"];
export const BACKGROUNDS=["paper","sky","night","garden"];
export const EMPTY_SCENE=Object.freeze({title:"",background:"paper",nodes:Object.freeze([])});
const idPattern=/^[a-zA-Z0-9_-]{1,24}$/;
const obj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const number=(v,min,max)=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
const text=(v,max)=>typeof v==="string"&&v.length<=max&&!/[\u0000-\u001f]/.test(v);
const id=v=>typeof v==="string"&&idPattern.test(v);
function node(v){
 if(!obj(v)||!id(v.id)||!KINDS.includes(v.kind)||!number(v.x,0,320)||!number(v.y,0,180)||!number(v.size,12,120))return null;
 if(v.color!==undefined&&!COLORS.includes(v.color)||v.rotation!==undefined&&!number(v.rotation,-180,180)||v.motion!==undefined&&!MOTIONS.includes(v.motion)||v.text!==undefined&&!text(v.text,60))return null;
 if(v.kind==="label"&&(!text(v.text,60)||!v.text.trim()))return null;
 return {id:v.id,kind:v.kind,x:v.x,y:v.y,size:v.size,color:v.color??"ink",rotation:v.rotation??0,motion:v.motion??"none",text:v.text??""};
}
export function applyCanvasPatch(scene,args){
 if(!obj(args)||!["replace","upsert","remove","clear"].includes(args.action))return null;
 if(args.title!==undefined&&!text(args.title,80)||args.background!==undefined&&!BACKGROUNDS.includes(args.background))return null;
 if(args.action==="clear")return EMPTY_SCENE;
 let nodes=args.action==="replace"?[]:[...scene.nodes];
 if(args.action==="remove"){
  if(!Array.isArray(args.ids)||!args.ids.length||args.ids.length>24||!args.ids.every(id))return null;
  nodes=nodes.filter(n=>!args.ids.includes(n.id));
 }else{
  if(!Array.isArray(args.nodes)||!args.nodes.length||args.nodes.length>16)return null;
  const seen=new Set();
  for(const raw of args.nodes){
   const n=node(raw);if(!n||seen.has(n.id))return null;
   seen.add(n.id);const i=nodes.findIndex(old=>old.id===n.id);
   if(i<0)nodes.push(n);else nodes[i]=n;
  }
 }
 if(nodes.length>24)return null;
 return {title:args.title??(args.action==="replace"?"":scene.title),background:args.background??scene.background,nodes};
}
const str={type:"STRING"},num={type:"NUMBER"},choice=values=>({...str,enum:values});
export const CANVAS_TOOLS=[{functionDeclarations:[{
 name:CANVAS_TOOL,
 description:"Create or edit a playful local illustration with a 320 by 180 canvas. Put objects at center coordinates x/y, size in pixels. Layer in array order. Replace for a new scene, upsert with stable IDs to move, resize or change existing objects (send full object each time), remove by IDs, clear to empty. Use short labels; no external images, URLs or markup.",
 parameters:{type:"OBJECT",properties:{
  action:choice(["replace","upsert","remove","clear"]),title:str,background:choice(BACKGROUNDS),ids:{type:"ARRAY",items:str},
  nodes:{type:"ARRAY",items:{type:"OBJECT",properties:{id:str,kind:choice(KINDS),x:num,y:num,size:num,color:choice(COLORS),rotation:num,motion:choice(MOTIONS),text:str},required:["id","kind","x","y","size"]}}
 },required:["action"]}
}]}];
export const CANVAS_POLICY="\n[OPTIONAL CREATIVE CANVAS — ADMIN WEB EXPERIMENT] When the user explicitly asks to draw, add, move, change, or erase a picture, you MUST call update_friend_canvas in that turn before describing the result. Do not just verbally describe what you would draw. For a first illustration use action replace, for example: {action:replace,background:sky,nodes:[{id:house,kind:house,x:150,y:105,size:80,color:rose},{id:cat,kind:cat,x:235,y:145,size:42,color:gold},{id:sun,kind:sun,x:270,y:38,size:45,color:gold}]}. During ordinary conversation call it when a funny visual or imaginative scene is useful. Compose a small coherent scene with 2–8 objects; leave space for labels, use varied sizes and colors. Use the same language as your spoken reply. Keep talking naturally without reading tool arguments aloud. Follow the user's edits with stable IDs. Do not force a game, interrupt the user, draw every turn, or claim a failed tool rendered. If unavailable, continue normal voice chat. The canvas is fictional illustration, not factual evidence.";
