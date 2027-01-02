import type {QuizOutcomeVisual} from "./quizOutcomes";
import type {DuckAction} from "../components/KooloDuckBuddy";
import {PROP_BASE,SPRITE_BASE} from "./duckCanvasShared";
import type {TheaterPoseId,TheaterPropKind} from "./duckTheaterScenes";
import type {DuckOutfitId} from "./duckWardrobe";
import {
  CAT_V2_POSE_MAP,
  DUCK_V2_POSE_MAP,
  PROP_URLS,
  SCENE_BG_URLS,
  SHEET_URLS,
  type SheetFrameRef,
} from "./duckTheaterV2/assets";
import type {
  CatV2Pose,
  DuckV2Pose,
  TheaterBeat,
  TheaterCue,
  TheaterFxId,
  TheaterPropsState,
  TheaterSceneId,
  TheaterSpeaker,
} from "./duckTheaterV2/types";

export const GODOT_STAGE_PROTOCOL_VERSION=1;
export const UNIVERSAL_STAGE_BASE="/godot-stage-preview/";
export const UNIVERSAL_STAGE_MARKER="koolo-stage-v1";
export const LEGACY_MORNING_BASE="/godot-morning-preview/";
export const LEGACY_MORNING_MARKER="morning-v3";

export type GodotStageMode="tips"|"theater";
export type GodotStageCoat="star"|"classic";

export interface GodotSheetRef{
  url:string;
  frame:number;
  cols:number;
  rows:number;
  animateAll?:boolean;
  loop?:boolean;
}

export type TipsPropDepth="front"|"behind"|"inside"|"between"|"over"|"under";

export interface TipsPropUrls{
  main?:string;
  back?:string;
  front?:string;
}

export interface TipsPoseLayout{
  duckX:number;
  duckY:number;
  propX:number;
  propY:number;
  depth:TipsPropDepth;
  duckScale:number;
  propScale:number;
}

export interface GodotTipsDirective{
  version:number;
  mode:"tips";
  lessonId:string;
  guided:boolean;
  beatIndex:number;
  beatId:string;
  playing:boolean;
  restart:boolean;
  speaking:boolean;
  reducedMotion:boolean;
  coat:GodotStageCoat;
  outfit?:DuckOutfitId;
  bgUrl:string;
  classroomBgUrl?:string;
  catStudentUrl?:string;
  duckAction:DuckAction;
  duckSpriteUrl:string;
  prop:TheaterPropKind;
  propUrls:TipsPropUrls;
  pose:TheaterPoseId;
  layout:TipsPoseLayout;
  cardText?:string;
  quizOutcome?:QuizOutcomeVisual;
  fx:"none"|"star"|"question"|"aha"|"steam";
  pickedState:"none"|"correct"|"incorrect";
  choosing?:boolean;
  speaker?:"duck"|"cat"|"none";
  subtitleEn:string;
  subtitleZh:string;
  customPlugin?:"morning-wake-up";
}

export interface GodotTheaterDirective{
  version:number;
  mode:"theater";
  episodeId:string;
  beatId:string;
  scene:TheaterSceneId;
  bgUrl:string;
  playing:boolean;
  restart:boolean;
  speaking:boolean;
  choosing:boolean;
  reducedMotion:boolean;
  coat:GodotStageCoat;
  outfit?:DuckOutfitId;
  duckPose:DuckV2Pose;
  catPose:CatV2Pose;
  duckSheet:GodotSheetRef;
  catSheet:GodotSheetRef;
  duckLoopPoses?:readonly DuckV2Pose[];
  duckLoopFps?:number;
  duckX:number;
  catX:number;
  camZoom:number;
  camX:number;
  camShake?:number;
  durationMs:number;
  speaker:TheaterSpeaker;
  fx:TheaterFxId;
  props:TheaterPropsState;
  propUrls:Record<string,string>;
  cueSheets:Record<string,GodotSheetRef>;
  cues:readonly TheaterCue[];
}

export type GodotStageDirective=GodotTipsDirective|GodotTheaterDirective;

export type GodotStageGuestMessage=
  |{type:"ready";legacy?:boolean;protocolVersion:number}
  |{type:"prepared"}
  |{type:"failed";legacy?:boolean;reason?:string}
  |{type:"telemetry";fps:number;bootMs?:number};

export interface TipsBeatLike{
  id:string;
  subtitleEn:string;
  subtitleZh:string;
  duckAction:DuckAction;
  prop:TheaterPropKind;
  pose:TheaterPoseId;
  cardText?:string;
  quizOutcome?:QuizOutcomeVisual;
  fx?:"none"|"star"|"question"|"aha"|"steam";
}

const LOCAL_HOSTS=new Set(["localhost","127.0.0.1","[::1]"]);

export function isLoopbackHost(hostname:string):boolean{
  return LOCAL_HOSTS.has(hostname);
}

function readStageParam(search:string,hash:string,key:string):string|null{
  const direct=new URLSearchParams(search).get(key);
  if(direct!==null)return direct;
  const queryIndex=hash.indexOf("?");
  if(queryIndex>=0){
    return new URLSearchParams(hash.slice(queryIndex+1)).get(key);
  }
  return null;
}

export function isGodotStageEnabled(search:string,_hostname:string,eligible=true,hash=""):boolean{
  if(!eligible)return false;
  if(readStageParam(search,hash,"duckStage")==="canvas")return false;
  if(readStageParam(search,hash,"godotStage")==="0")return false;
  return true;
}

export function resolveGodotStageCoat(search:string,hash=""):GodotStageCoat{
  return readStageParam(search,hash,"coat")==="classic"?"classic":"star";
}

export function duckActionSpriteUrl(action:DuckAction):string{
  return `${SPRITE_BASE}/duck_${action}_f6_320x320.webp`;
}

export function tipsPropUrls(prop:TheaterPropKind):TipsPropUrls{
  if(prop==="box"){
    return {
      main:`${PROP_BASE}/prop_box.webp`,
      back:`${PROP_BASE}/prop_box_back.webp`,
      front:`${PROP_BASE}/prop_box_front.webp`,
    };
  }
  if(prop==="coffee")return {main:`${PROP_BASE}/prop_coffee.webp`};
  if(prop==="book")return {main:`${PROP_BASE}/prop_book.webp`};
  if(prop==="key")return {main:`${PROP_BASE}/prop_key.webp`};
  return {main:`${PROP_BASE}/prop_chalkboard.webp`};
}

const DEFAULT_TIPS_LAYOUT:TipsPoseLayout={
  duckX:0.38,duckY:0.70,propX:0.64,propY:0.74,depth:"front",duckScale:1,propScale:1,
};

const TIPS_POSE_LAYOUTS:Record<TheaterPoseId,TipsPoseLayout>={
  in_box:{duckX:0.50,duckY:0.66,propX:0.50,propY:0.74,depth:"inside",duckScale:0.88,propScale:1.12},
  into_box:{duckX:0.50,duckY:0.58,propX:0.50,propY:0.74,depth:"inside",duckScale:0.90,propScale:1.12},
  out_of_box:{duckX:0.68,duckY:0.68,propX:0.38,propY:0.75,depth:"front",duckScale:1.0,propScale:1.02},
  on_box:{duckX:0.50,duckY:0.46,propX:0.50,propY:0.76,depth:"over",duckScale:0.92,propScale:1.08},
  over_box:{duckX:0.50,duckY:0.38,propX:0.50,propY:0.76,depth:"over",duckScale:0.92,propScale:1.05},
  under_box:{duckX:0.50,duckY:0.78,propX:0.50,propY:0.56,depth:"under",duckScale:0.84,propScale:1.08},
  at_box:{duckX:0.32,duckY:0.70,propX:0.62,propY:0.74,depth:"front",duckScale:1.0,propScale:1.0},
  behind_box:{duckX:0.50,duckY:0.62,propX:0.50,propY:0.75,depth:"behind",duckScale:0.90,propScale:1.12},
  in_front_box:{duckX:0.50,duckY:0.74,propX:0.50,propY:0.66,depth:"front",duckScale:1.02,propScale:1.04},
  between_boxes:{duckX:0.50,duckY:0.70,propX:0.50,propY:0.74,depth:"between",duckScale:0.90,propScale:0.86},
  hold_prop:{duckX:0.40,duckY:0.70,propX:0.56,propY:0.66,depth:"front",duckScale:1.0,propScale:0.74},
  pick_prop:{duckX:0.40,duckY:0.72,propX:0.58,propY:0.78,depth:"front",duckScale:1.0,propScale:0.74},
  give_prop:{duckX:0.36,duckY:0.70,propX:0.62,propY:0.66,depth:"front",duckScale:1.0,propScale:0.76},
  bring_prop:{duckX:0.46,duckY:0.70,propX:0.62,propY:0.67,depth:"front",duckScale:1.0,propScale:0.76},
  take_prop:{duckX:0.54,duckY:0.70,propX:0.38,propY:0.68,depth:"front",duckScale:1.0,propScale:0.76},
  find_prop:{duckX:0.36,duckY:0.70,propX:0.64,propY:0.74,depth:"front",duckScale:1.0,propScale:0.82},
  drop_prop:{duckX:0.38,duckY:0.68,propX:0.62,propY:0.84,depth:"front",duckScale:1.0,propScale:0.76},
  card_focus:{duckX:0.34,duckY:0.72,propX:0.64,propY:0.52,depth:"front",duckScale:0.96,propScale:1.0},
  card_ok:{duckX:0.36,duckY:0.70,propX:0.64,propY:0.52,depth:"front",duckScale:1.0,propScale:1.0},
  card_warn:{duckX:0.36,duckY:0.72,propX:0.64,propY:0.52,depth:"front",duckScale:0.96,propScale:1.0},
};

export function tipsPoseLayout(pose:TheaterPoseId):TipsPoseLayout{
  return TIPS_POSE_LAYOUTS[pose]??DEFAULT_TIPS_LAYOUT;
}

// Stage sets support the story, without changing the lesson or blackboard.
export function tipsClassroomFile(lessonId:string):string{
  switch(lessonId){
    case "get": return "bg_cafe.webp";
    case "hard-vs-hardly": return "bg_office.webp";
    case "take": case "put": case "want": case "turn-on": case "feel": case "wake-up":
      return "bg_daily.webp";
    default: return "bg_classroom.webp";
  }
}

export function buildTipsDirective(input:{
  lessonId:string;
  guided?:boolean;
  beatIndex:number;
  beat:TipsBeatLike;
  bgUrl:string;
  playing:boolean;
  restart:boolean;
  speaking:boolean;
  reducedMotion:boolean;
  coat:GodotStageCoat;
  outfit?:DuckOutfitId;
  pickedState:"none"|"correct"|"incorrect";
  choosing?:boolean;
  speaker?:"duck"|"cat"|"none";
  customPlugin?:"morning-wake-up";
}):GodotTipsDirective{
  const guided=Boolean(input.guided);
  return {
    version:GODOT_STAGE_PROTOCOL_VERSION,
    mode:"tips",
    lessonId:input.lessonId,
    guided,
    beatIndex:input.beatIndex,
    beatId:input.beat.id,
    playing:input.playing,
    restart:input.restart,
    speaking:input.speaking,
    reducedMotion:input.reducedMotion,
    coat:input.coat,
    ...(input.outfit?{outfit:input.outfit}:{}),
    bgUrl:input.bgUrl,
    ...(guided?{
      classroomBgUrl:`${PROP_BASE}/${tipsClassroomFile(input.lessonId)}`,
      catStudentUrl:`${PROP_BASE}/prop_cat_student_f6_220x220.webp`,
    }:{}),
    duckAction:input.beat.duckAction,
    duckSpriteUrl:duckActionSpriteUrl(input.beat.duckAction),
    prop:input.beat.prop,
    propUrls:tipsPropUrls(input.beat.prop),
    pose:input.beat.pose,
    layout:tipsPoseLayout(input.beat.pose),
    ...(input.beat.cardText?{cardText:input.beat.cardText}:{}),
    ...(input.beat.quizOutcome?{quizOutcome:input.beat.quizOutcome}:{}),
    fx:input.beat.fx??"none",
    pickedState:input.pickedState,
    choosing:Boolean(input.choosing),
    speaker:input.speaker??"none",
    subtitleEn:input.beat.subtitleEn,
    subtitleZh:input.beat.subtitleZh,
    ...(input.customPlugin?{customPlugin:input.customPlugin}:{}),
  };
}

export function resolveTheaterSheetRef(ref:SheetFrameRef):GodotSheetRef{
  return {
    url:SHEET_URLS[ref.sheet]??"",
    frame:ref.frame,
    cols:ref.cols,
    rows:ref.rows,
    ...(ref.animateAll?{animateAll:true}:{}),
    ...(ref.loop!==undefined?{loop:ref.loop}:{}),
  };
}

export function buildTheaterDirective(input:{
  episodeId:string;
  beat:TheaterBeat;
  playing:boolean;
  restart:boolean;
  speaking:boolean;
  choosing:boolean;
  reducedMotion:boolean;
  coat:GodotStageCoat;
  outfit?:DuckOutfitId;
}):GodotTheaterDirective{
  const {beat}=input;
  const props=beat.props??{};
  const propUrls:Record<string,string>={};
  if(props.billOnTable&&PROP_URLS.bill)propUrls.bill=PROP_URLS.bill;
  if(props.longBillLength&&PROP_URLS.long_bill)propUrls.long_bill=PROP_URLS.long_bill;
  if(props.cakeCount&&PROP_URLS.cake)propUrls.cake=PROP_URLS.cake;
  if(beat.scene==="dishwash"&&PROP_URLS.dishes_stack)propUrls.dishes_stack=PROP_URLS.dishes_stack;
  if(props.centerProp&&PROP_URLS[props.centerProp])propUrls[props.centerProp]=PROP_URLS[props.centerProp];
  if(beat.scene==="cafe"&&props.billOnTable!==undefined&&PROP_URLS.coffee)propUrls.coffee=PROP_URLS.coffee;

  const cueSheets:Record<string,GodotSheetRef>={};
  const registerDuck=(pose:DuckV2Pose)=>{
    const key=`duck:${pose}`;
    if(!cueSheets[key])cueSheets[key]=resolveTheaterSheetRef(DUCK_V2_POSE_MAP[pose]);
  };
  const registerCat=(pose:CatV2Pose)=>{
    const key=`cat:${pose}`;
    if(!cueSheets[key])cueSheets[key]=resolveTheaterSheetRef(CAT_V2_POSE_MAP[pose]);
  };
  registerDuck(beat.duckPose);
  registerCat(beat.catPose);
  for(const pose of beat.duckLoopPoses??[])registerDuck(pose);
  for(const cue of beat.cues??[]){
    if(cue.duck)registerDuck(cue.duck);
    if(cue.cat)registerCat(cue.cat);
  }

  return {
    version:GODOT_STAGE_PROTOCOL_VERSION,
    mode:"theater",
    episodeId:input.episodeId,
    beatId:beat.id,
    scene:beat.scene,
    bgUrl:SCENE_BG_URLS[beat.scene]??"",
    playing:input.playing,
    restart:input.restart,
    speaking:input.speaking,
    choosing:input.choosing,
    reducedMotion:input.reducedMotion,
    coat:input.coat,
    ...(input.outfit?{outfit:input.outfit}:{}),
    duckPose:beat.duckPose,
    catPose:beat.catPose,
    duckSheet:resolveTheaterSheetRef(DUCK_V2_POSE_MAP[beat.duckPose]),
    catSheet:resolveTheaterSheetRef(CAT_V2_POSE_MAP[beat.catPose]),
    ...(beat.duckLoopPoses?.length?{duckLoopPoses:beat.duckLoopPoses,duckLoopFps:beat.duckLoopFps??4}:{}),
    duckX:beat.duckX??0.36,
    catX:beat.catX??0.74,
    camZoom:beat.camZoom??1,
    camX:beat.camX??0.5,
    ...(beat.camShake?{camShake:beat.camShake}:{}),
    durationMs:beat.durationMs,
    speaker:beat.speaker??"none",
    fx:beat.fx??"none",
    props,
    propUrls,
    cueSheets,
    cues:beat.cues??[],
  };
}

export function stageCueKey(directive:GodotStageDirective,replay:number):string{
  if(directive.mode==="tips"){
    return `tips:${directive.lessonId}:${directive.beatIndex}:${directive.beatId}:${replay}`;
  }
  return `theater:${directive.episodeId}:${directive.beatId}:${replay}`;
}

export function serializeStageDirective(directive:GodotStageDirective):string{
  return JSON.stringify(directive);
}

export function parseStageGuestMessage(data:unknown):GodotStageGuestMessage|null{
  if(data==="koolo-morning-ready"){
    return {type:"ready",legacy:true,protocolVersion:0};
  }
  if(data==="koolo-morning-failed"){
    return {type:"failed",legacy:true};
  }
  if(!data||typeof data!=="object")return null;
  const record=data as Record<string,unknown>;
  if(record.type==="koolo-stage-ready"){
    const protocolVersion=typeof record.version==="number"?record.version:GODOT_STAGE_PROTOCOL_VERSION;
    return {type:"ready",protocolVersion};
  }
  if(record.type==="koolo-stage-prepared")return {type:"prepared"};
  if(record.type==="koolo-stage-failed"){
    return {type:"failed",reason:typeof record.reason==="string"?record.reason:undefined};
  }
  if(record.type==="koolo-stage-telemetry"&&typeof record.fps==="number"){
    return {
      type:"telemetry",
      fps:record.fps,
      bootMs:typeof record.bootMs==="number"?record.bootMs:undefined,
    };
  }
  return null;
}
