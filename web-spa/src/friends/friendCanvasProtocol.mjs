// Web-only, ephemeral scene protocol. Model output is data, never markup or code.
import {EXTRA_KINDS, EXPRESSIONS, POSES, HAIR, OUTFITS} from "./friendCanvasAssets.mjs";

export const CANVAS_TOOL = "update_friend_canvas";
export const KINDS = [
 "person","cat","house","tree","car","coffee","cloud","sun","desk","book","heart","star","phone","bag","circle","square","line","label",
 "drawing",...EXTRA_KINDS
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

// One absolute subpath per stroke. Rebuild from validated tokens only.
const arity = {M:2,L:2,Q:4,C:6};
function strokePath(d) {
 if (!text(d,384) || !/^[MLQCZ0-9., -]+$/.test(d)) return null;
 const tokens = d.replace(/([MLQCZ])/g," $1 ").trim().split(/[ ,]+/);
 if (tokens[0]!=="M" || tokens.length<6) return null;
 const closed=tokens.at(-1)==="Z";
 if (closed) tokens.pop();
 const output=[];
 for (let i=0;i<tokens.length;) {
  const command=tokens[i++];
  if (!arity[command] || (command==="M" && output.length)) return null;
  output.push(command);
  for (let j=0;j<arity[command];j++) {
   const token=tokens[i++];
   if (!/^-?\d+(?:\.\d+)?$/.test(token) || !number(Number(token),-60,60)) return null;
   output.push(token);
  }
 }
 return output.join(" ")+(closed?" Z":"");
}

function drawingStrokes(strokes) {
 if (!Array.isArray(strokes) || !strokes.length || strokes.length>16) return null;
 const result=[];
 for (const stroke of strokes) {
  if (!obj(stroke) || !ownKeys(stroke,["d","color","fill","width"])) return null;
  const {color,fill,width}=stroke;
  if (color!==undefined && !COLORS.includes(color) || fill!==undefined && !COLORS.includes(fill)
      || width!==undefined && !number(width,0.25,8)) return null;
  const d=strokePath(stroke.d);
  if (!d || d.length>384) return null;
  result.push({...stroke,d});
 }
 return result;
}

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

const ignoreIssue = () => {};
function reject(report, message) {
 report(message);
 return null;
}

export function applyCanvasPatch(scene, args, report=ignoreIssue) {
 if (!obj(args) || !patchActions.includes(args.action)) return null;
 const {action,title,background} = args;
 if (title!==undefined && !text(title,80) || background!==undefined && !BACKGROUNDS.includes(background)) return null;
 if (action==="clear") return EMPTY_SCENE;
 let nodes = action==="replace" ? [] : [...scene.nodes];
 if (action==="remove") {
  if (!Array.isArray(args.ids) || !args.ids.length || args.ids.length>24 || !args.ids.every(id)) return reject(report,"ids: provide 1–24 valid object IDs.");
  nodes=nodes.filter(n => !args.ids.includes(n.id));
 } else {
  if (!Array.isArray(args.nodes) || !args.nodes.length || args.nodes.length>16) return reject(report,"nodes: provide 1–16 objects.");
  const seen = new Set();
  for (const [position, raw] of args.nodes.entries()) {
   const path = "nodes[" + position + "]";
   if (!obj(raw) || !id(raw.id)) return reject(report,path+".id: use 1–24 letters, digits, underscores or hyphens.");
   if (seen.has(raw.id)) return reject(report,path+".id: duplicate object ID.");
   const index = nodes.findIndex(old => old.id===raw.id);
   const existing = nodes[index];
   const value = existing && (raw.kind===undefined || raw.kind===existing.kind) ? {...existing,...raw} : raw;
   if (!KINDS.includes(value.kind)) return reject(report,path+".kind: choose a supported kind; new objects need kind.");
   if (!xPosition(value.x)) return reject(report,path+".x: provide a number from 0 to 320.");
   if (!yPosition(value.y)) return reject(report,path+".y: provide a number from 0 to 180.");
   if (!objectSize(value.size)) return reject(report,path+".size: provide a number from 12 to 120.");
   for (const [key, allowed] of Object.entries(appearance)) {
    if (value[key]!==undefined && (value.kind!=="person" || !allowed.includes(value[key]))) {
     return reject(report,path+"."+key+": choose a supported value; this field is only for person.");
    }
   }
   const drawing=value.kind==="drawing";
   if (!drawing && value.strokes!==undefined) return reject(report,path+".strokes: only for drawing.");
   const strokes=drawing && drawingStrokes(value.strokes);
   if (drawing && !strokes) return reject(report,path+".strokes: use 1–16 strokes. Each d starts with M then explicit L/Q/C commands, optional final Z, coordinates -60 to 60, max 384 characters. Use palette colors and width 0.25–8.");
   const next = node(value);
   if (!next) return reject(report,path+": check color, rotation, motion, text, opacity and person-only appearance fields.");
   if (strokes) next.strokes=strokes;
   seen.add(next.id);
   if (index<0) nodes.push(next);
   else nodes[index]=next;
  }
 }
 if (nodes.length>24) return reject(report,"nodes: the scene can hold at most 24 objects.");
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

function frame(scene, step, sequence, report) {
 if (!obj(step) || !ownKeys(step,frameKeys)) return reject(report,"Use only properties declared for this action or sequence step.");
 const {action="animate",animations:inputs=[],duration=sequence?950:0} = step;
 if (!frameActions.includes(action)) return reject(report,"action: use replace, upsert, remove, clear or animate.");
 if (!Array.isArray(inputs) || inputs.length>6) return reject(report,"animations: provide up to 6 effects.");
 if (!number(duration,sequence?300:0,2600)) return reject(report,"duration: use milliseconds (300–2600 for sequence steps).");
 if (step.nodes!==undefined && !["replace","upsert"].includes(action)) return reject(report,"nodes: use action replace or upsert.");
 if (step.ids!==undefined && action!=="remove") return reject(report,"ids: use action remove.");
 if (action==="clear" && (step.title!==undefined || step.background!==undefined || inputs.length)) return reject(report,"clear: omit title, background and animations.");
 if (action==="animate" && !inputs.length && step.title===undefined && step.background===undefined) return reject(report,"animate: provide animations, a title or a background.");
 if (step.title!==undefined && !text(step.title,80)) return reject(report,"title: use up to 80 characters without line breaks.");
 if (step.background!==undefined && !BACKGROUNDS.includes(step.background)) return reject(report,"background: choose a declared background.");
 let next = action==="animate"
  ? {...scene,title:step.title??scene.title,background:step.background??scene.background}
  : applyCanvasPatch(scene,step,report);
 if (!next) return null;
 const animations = [];
 const targets = new Set();
 for (const [index, input] of inputs.entries()) {
  const result = animate(next,input);
  if (!result) {
   const targetMissing = obj(input) && effects.includes(input.effect) && input.effect!=="camera" && !next.nodes.some(node => node.id===input.id);
   return reject(report,"animations["+index+"]: "+(targetMissing ? "use an ID present in this step." : "check effect fields and duration (100–1800 ms)."));
  }
  if (targets.has(result.animation.id)) return reject(report,"animations["+index+"]: apply only one effect per object or camera in each step.");
  const {animation} = result;
  targets.add(animation.id);
  animations.push(animation);
  next=result.scene;
 }
 return {scene:next,duration:Math.max(duration,...animations.map(animation => animation.duration)),animations};
}

export function compileCanvasCommand(scene, args, report=ignoreIssue) {
 if (!obj(args)) return reject(report,"Send an object with an action.");
 if (args.action!=="sequence") {
  if (!frameActions.includes(args.action)) return reject(report,"action: choose a declared action.");
  const next = frame(scene,args,false,report);
  if (!next) return null;
  return withinSizeLimit(args)?[next]:reject(report,"Keep the command within 16 KiB.");
 }
 if (!ownKeys(args,["action","steps"]) || !Array.isArray(args.steps) || args.steps.length<2 || args.steps.length>4) {
  return reject(report,"For action sequence, send only action and 2–4 steps. Put scene properties inside each step.");
 }
 const frames = [];
 for (const [index, step] of args.steps.entries()) {
  const next = frame(scene,step,true,issue=>report("steps["+index+"]. "+issue));
  if (!next) return null;
  frames.push(next);
  scene=next.scene;
 }
 return withinSizeLimit(args)?frames:reject(report,"Keep the command within 16 KiB.");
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
 strokes:array({...object({d:{...str,description:"One absolute path: M x y then explicit L x y, Q cx cy x y or C ax ay bx by x y; optional Z. Local coordinates -60 to 60."},color:choice(COLORS),fill:choice(COLORS),width:num}),required:["d"]}),
 expression:choice(EXPRESSIONS),pose:choice(POSES),hair:choice(HAIR),outfit:choice(OUTFITS)
};
const nodeKeys = Object.keys(nodeProperties);
const frameProperties = {
 action:choice(frameActions),title:str,background:choice(BACKGROUNDS),ids:array(str),
 nodes:array({...object(nodeProperties),required:["id"]}),
 animations:array({...object({effect:choice(effects),id:str,duration:num,x:num,y:num,size:num,opacity:num,expression:choice(EXPRESSIONS),zoom:num}),required:["effect"]}),
 duration:num
};
const frameKeys = Object.keys(frameProperties);
export const CANVAS_TOOLS = [{functionDeclarations:[{
 name:CANVAS_TOOL,
 description:"Create or edit a local SVG illustration. Canvas 320×180; x/y are object centers, size 12–120. Array order is back to front. Use replace for new scenes, upsert existing IDs with only the fields to change; always give id, kind, x, y and size for new or replacement objects, remove by IDs, clear, or animate for effects and background changes. Use sequence with 2–4 steps using the same properties. Each step applies its patch, plays up to 6 concurrent effects on distinct targets, and stays visible for at least duration (300–2600 ms, default 950). move/fall use id/x/y (fall must go down), grow id/size (larger), fade id/opacity (0–1), expression id/expression on a person, shake/pulse id, camera x/y/zoom (1–2.5; reset 160/90/1). Effect duration 100–1800 ms. Use short labels; no markup or external media.",
 parameters:{...object({...frameProperties,action:choice([...frameActions,"sequence"]),steps:array(object(frameProperties))}),required:["action"]}
}]}];

export const CANVAS_POLICY = `
[OPTIONAL CREATIVE CANVAS — ADMIN WEB EXPERIMENT]
When the user asks to draw, edit, animate, or erase, call update_friend_canvas in that turn before describing the result. Use it on your own when a visual joke or imagined scene fits the conversation. Let your established personality guide the visual style.
Draw the main subject yourself with kind "drawing", even when a preset exists. Invent a distinct silhouette, then add features in stroke order. Reserve presets for supporting props or explicit requests. Use one node per independently editable part. Local (0,0) is the node center, y down; -30 to 30 spans its size. Use 1–16 strokes per drawing, each d up to 384 characters, width 0.25–8 (default 2), optional palette fill, outline defaults to node color. Example wing: {"id":"wing","kind":"drawing","x":160,"y":90,"size":80,"strokes":[{"d":"M -24 12 Q -12 -28 25 -20 Q 16 10 -24 12 Z","fill":"mint"},{"d":"M -20 10 L 8 -8","width":1}]}. To reshape a part upsert its full strokes list. For large sketches add details in later upserts.
Compose objects at varied scales and positions. Try oversized props, expressive faces, playful timing, surprising reversals, or silent reaction shots. Set a person's expression, pose, hair, and outfit as needed. For a short skit use one sequence with 2–4 beats, such as failure, relief, and a new mishap. Use stable IDs and action upsert to add or edit objects while preserving the scene. For a dog or tree that is not present yet, send its id, kind, x, y and size. Animal shapes do not accept person-only expression, pose, hair or outfit. For example, a lively dog can use motion bounce or a pulse effect. If a draw fails, follow the returned hint and retry once before describing the result. For a rainy night without losing the current scene, upsert a rain prop with background night.
After a drawing, the app may send up to two screenshots of your own rendered scene tagged CANVAS SELF-REVIEW. Treat them as internal visual feedback, not as learner input. Check the last requested composition and correct only meaningful errors with stable IDs. If the scene is good enough, make no tool call. Never start a new subject or ask a new question during this review. Keep the selected chat language for any labels and speech. Continue talking naturally. Do not interrupt the user, turn the conversation into a quiz or fixed game, draw every turn, read tool arguments aloud, or claim a failed call rendered. If unavailable, continue normal voice chat. The canvas is fictional illustration.
`;
