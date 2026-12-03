// Web-only, ephemeral scene protocol. Model output is data, never markup or code.
import {EXTRA_KINDS, EXPRESSIONS, POSES, HAIR, OUTFITS} from "./friendCanvasAssets.mjs";

export const CANVAS_TOOL = "update_friend_canvas";
export const KINDS = [
 "person","cat","house","tree","car","coffee","cloud","sun","desk","book","heart","star","phone","bag","circle","square","line","label",
 ...EXTRA_KINDS
];
export const COLORS = ["rose","blue","mint","gold","purple","ink","white"];
export const MOTIONS = ["none","bounce","wiggle","pop"];
export const BACKGROUNDS = ["paper","sky","night","garden","rain","coast"];
export const EMPTY_SCENE = Object.freeze({title:"",background:"paper",nodes:Object.freeze([])});
const DEFAULT_CAMERA = Object.freeze({x:160,y:90,zoom:1});
const patchActions = ["replace","upsert","remove","clear"];
const frameActions = [...patchActions,"animate"];
const effects = ["move","shake","fall","grow","fade","pulse","expression","camera"];
const appearance = {expression:EXPRESSIONS,pose:POSES,hair:HAIR,outfit:OUTFITS};
const ownKeys = (value, keys) => Object.keys(value).every(key => keys.includes(key));
const obj = v => v!==null && typeof v==="object" && !Array.isArray(v);
const number = (v, min, max) => typeof v==="number" && Number.isFinite(v) && v>=min && v<=max;
const text = (v, max) => typeof v==="string" && v.length<=max && !/[\u0000-\u001f]/.test(v);
const id = v => typeof v==="string" && /^[a-zA-Z0-9_-]{1,24}$/.test(v);
const xPosition = value => number(value,0,320);
const yPosition = value => number(value,0,180);
const objectSize = value => number(value,12,120);
const opacity = value => number(value,0,1);

function node(value) {
 if (!obj(value) || !ownKeys(value,nodeKeys)) return null;
 const {id:nodeId,kind,x,y,size,color="ink",rotation=0,motion="none",text:label="",opacity:alpha} = value;
 if (!id(nodeId) || !KINDS.includes(kind) || !xPosition(x) || !yPosition(y) || !objectSize(size)) return null;
 if (!COLORS.includes(color) || !number(rotation,-180,180) || !MOTIONS.includes(motion) || !text(label,60)) return null;
 if (kind==="label" && !label.trim() || alpha!==undefined && !opacity(alpha)) return null;
 const result = {id:nodeId,kind,x,y,size,color,rotation,motion,text:label};
 if (alpha!==undefined) result.opacity=alpha;
 for (const [key, values] of Object.entries(appearance)) {
  if (value[key]===undefined) continue;
  if (kind!=="person" || !values.includes(value[key])) return null;
  result[key]=value[key];
 }
 return result;
}

export function applyCanvasPatch(scene, args) {
 if (!obj(args) || !patchActions.includes(args.action)) return null;
 const {action,title,background} = args;
 if (title!==undefined && !text(title,80) || background!==undefined && !BACKGROUNDS.includes(background)) return null;
 if (action==="clear") return EMPTY_SCENE;
 let nodes = action==="replace" ? [] : [...scene.nodes];
 if (action==="remove") {
  if (!Array.isArray(args.ids) || !args.ids.length || args.ids.length>24 || !args.ids.every(id)) return null;
  nodes=nodes.filter(n => !args.ids.includes(n.id));
 } else {
  if (!Array.isArray(args.nodes) || !args.nodes.length || args.nodes.length>16) return null;
  const seen = new Set();
  for (const raw of args.nodes) {
   const next = node(raw);
   if (!next || seen.has(next.id)) return null;
   seen.add(next.id);
   const index = nodes.findIndex(old => old.id===next.id);
   if (index<0) nodes.push(next);
   else nodes[index]=next;
  }
 }
 if (nodes.length>24) return null;
 const next = {title:title??(action==="replace"?"":scene.title),background:background??scene.background,nodes};
 if (action!=="replace" && scene.camera) next.camera=scene.camera;
 return next;
}

const animationFields = {
 move:["x","y"],fall:["x","y"],grow:["size"],fade:["opacity"],shake:[],pulse:[],expression:["expression"],camera:["x","y","zoom"]
};

function animate(scene, raw) {
 if (!obj(raw) || !effects.includes(raw.effect)) return null;
 const {effect,id:target,duration=effect==="expression"?0:500,x,y,size,opacity:alpha,expression,zoom} = raw;
 const fields = animationFields[effect];
 if (!ownKeys(raw,["effect","duration",...(effect==="camera"?[]:["id"]),...fields])) return null;
 if (!number(duration,effect==="expression"?0:100,1800)) return null;
 const animation = {effect,duration};
 if (effect==="camera") {
  if (!xPosition(x) || !yPosition(y) || !number(zoom,1,2.5)) return null;
  animation.fromCamera=scene.camera??DEFAULT_CAMERA;
  return {scene:{...scene,camera:{x,y,zoom}},animation};
 }
 const from = scene.nodes.find(item => item.id===target);
 if (!from) return null;
 animation.id=from.id;
 animation.from=from;
 const next = {...from};
 switch (effect) {
  case "move":
  case "fall":
   if (!xPosition(x) || !yPosition(y) || effect==="fall" && y<=from.y) return null;
   next.x=x;
   next.y=y;
   break;
  case "grow":
   if (!objectSize(size) || size<=from.size) return null;
   next.size=size;
   break;
  case "fade":
   if (!opacity(alpha)) return null;
   next.opacity=alpha;
   break;
  case "expression":
   if (from.kind!=="person" || !EXPRESSIONS.includes(expression)) return null;
   next.expression=expression;
   break;
 }
 return {scene:{...scene,nodes:scene.nodes.map(item => item.id===target?next:item)},animation};
}

function frame(scene, step, sequence) {
 if (!obj(step) || !ownKeys(step,frameKeys)) return null;
 const {action="animate",animations:inputs=[],duration=sequence?950:0} = step;
 if (!frameActions.includes(action) || !Array.isArray(inputs) || inputs.length>6 || !number(duration,sequence?300:0,2600)) return null;
 if (step.nodes!==undefined && !["replace","upsert"].includes(action) || step.ids!==undefined && action!=="remove") return null;
 if (action==="clear" && (step.title!==undefined || step.background!==undefined || inputs.length)) return null;
 if (action==="animate" && !inputs.length && step.title===undefined && step.background===undefined) return null;
 if (step.title!==undefined && !text(step.title,80) || step.background!==undefined && !BACKGROUNDS.includes(step.background)) return null;
 let next = action==="animate"
  ? {...scene,title:step.title??scene.title,background:step.background??scene.background}
  : applyCanvasPatch(scene,step);
 if (!next) return null;
 const animations = [];
 const targets = new Set();
 for (const input of inputs) {
  const result = animate(next,input);
  if (!result || targets.has(result.animation.id)) return null;
  const {animation} = result;
  targets.add(animation.id);
  animations.push(animation);
  next=result.scene;
 }
 return {scene:next,duration:Math.max(duration,...animations.map(animation => animation.duration)),animations};
}

export function compileCanvasCommand(scene, args) {
 if (!obj(args)) return null;
 if (args.action!=="sequence") {
  if (!frameActions.includes(args.action)) return null;
  const next = frame(scene,args,false);
  return next && withinSizeLimit(args)?[next]:null;
 }
 if (!ownKeys(args,["action","steps"]) || !Array.isArray(args.steps) || args.steps.length<2 || args.steps.length>4) return null;
 const frames = [];
 for (const step of args.steps) {
  const next = frame(scene,step,true);
  if (!next) return null;
  frames.push(next);
  scene=next.scene;
 }
 return withinSizeLimit(args)?frames:null;
}

// Validate shape and bound its arrays and strings before encoding the payload.
function withinSizeLimit(args) {
 return new TextEncoder().encode(JSON.stringify(args)).byteLength<=16_384;
}

const str = {type:"STRING"};
const num = {type:"NUMBER"};
const choice = values => ({...str,enum:values});
const array = items => ({type:"ARRAY",items});
const object = properties => ({type:"OBJECT",properties});
const nodeProperties = {
 id:str,kind:choice(KINDS),x:num,y:num,size:num,color:choice(COLORS),rotation:num,motion:choice(MOTIONS),text:str,opacity:num,
 expression:choice(EXPRESSIONS),pose:choice(POSES),hair:choice(HAIR),outfit:choice(OUTFITS)
};
const nodeKeys = Object.keys(nodeProperties);
const frameProperties = {
 action:choice(frameActions),title:str,background:choice(BACKGROUNDS),ids:array(str),
 nodes:array({...object(nodeProperties),required:["id","kind","x","y","size"]}),
 animations:array({...object({effect:choice(effects),id:str,duration:num,x:num,y:num,size:num,opacity:num,expression:choice(EXPRESSIONS),zoom:num}),required:["effect"]}),
 duration:num
};
const frameKeys = Object.keys(frameProperties);
export const CANVAS_TOOLS = [{functionDeclarations:[{
 name:CANVAS_TOOL,
 description:"Create or edit a local SVG illustration. Canvas 320×180; x/y are object centers, size 12–120. Array order is back to front. Use replace for new scenes, upsert with full nodes and stable IDs, remove by IDs, clear, or animate for effects and background changes. Use sequence with 2–4 steps using the same properties. Each step applies its patch, plays up to 6 concurrent effects on distinct targets, and stays visible for at least duration (300–2600 ms, default 950). move/fall use id/x/y (fall must go down), grow id/size (larger), fade id/opacity (0–1), expression id/expression on a person, shake/pulse id, camera x/y/zoom (1–2.5; reset 160/90/1). Effect duration 100–1800 ms. Use short labels; no markup or external media.",
 parameters:{...object({...frameProperties,action:choice([...frameActions,"sequence"]),steps:array(object(frameProperties))}),required:["action"]}
}]}];

export const CANVAS_POLICY = `
[OPTIONAL CREATIVE CANVAS — ADMIN WEB EXPERIMENT]
When the user asks to draw, edit, animate, or erase, call update_friend_canvas in that turn before describing the result. Use it on your own when a visual joke or imagined scene fits the conversation. Let your established personality guide the visual style.
Compose 2–8 objects at varied scales and positions. Try oversized props, expressive faces, playful timing, surprising reversals, or silent reaction shots. Set a person's expression, pose, hair, and outfit as needed. For a short skit use one sequence with 2–4 beats, such as failure, relief, and a new mishap. Use stable IDs to follow spoken edits and preserve the rest of the scene. For a rainy night without losing the current scene, upsert a rain prop with background night.
Keep the selected chat language for any labels and speech. Continue talking naturally. Do not interrupt the user, turn the conversation into a quiz or fixed game, draw every turn, read tool arguments aloud, or claim a failed call rendered. If unavailable, continue normal voice chat. The canvas is fictional illustration.
`;
