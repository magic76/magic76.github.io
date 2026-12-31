import type {DuckAction} from "../components/KooloDuckBuddy";
import {SPRITE_BASE} from "./duckCanvasShared";
import type {TheaterPoseId,TheaterPropKind} from "./duckTheaterScenes";
import type {
  CatV2Pose,
  DuckV2Pose,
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

export interface GodotTipsDirective{
  version:number;
  mode:"tips";
  lessonId:string;
  beatIndex:number;
  beatId:string;
  playing:boolean;
  restart:boolean;
  speaking:boolean;
  reducedMotion:boolean;
  coat:GodotStageCoat;
  bgUrl:string;
  duckAction:DuckAction;
  duckSpriteUrl:string;
  prop:TheaterPropKind;
  pose:TheaterPoseId;
  fx:"none"|"star"|"question"|"aha"|"steam";
  pickedState:"none"|"correct"|"incorrect";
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
  duckPose:DuckV2Pose;
  catPose:CatV2Pose;
  duckSheet:GodotSheetRef;
  catSheet:GodotSheetRef;
  duckX:number;
  catX:number;
  camZoom:number;
  camX:number;
  speaker:TheaterSpeaker;
  fx:TheaterFxId;
  props:TheaterPropsState;
  cues:readonly TheaterCue[];
}

export type GodotStageDirective=GodotTipsDirective|GodotTheaterDirective;

export type GodotStageGuestMessage=
  |{type:"ready";legacy?:boolean;protocolVersion:number}
  |{type:"failed";legacy?:boolean;reason?:string}
  |{type:"telemetry";fps:number;bootMs?:number};

export interface TipsBeatLike{
  id:string;
  subtitleEn:string;
  subtitleZh:string;
  duckAction:DuckAction;
  prop:TheaterPropKind;
  pose:TheaterPoseId;
  fx?:"none"|"star"|"question"|"aha"|"steam";
}

const LOCAL_HOSTS=new Set(["localhost","127.0.0.1","[::1]"]);

export function isGodotStageEnabled(search:string,hostname:string,eligible=true):boolean{
  if(!eligible||!LOCAL_HOSTS.has(hostname))return false;
  const params=new URLSearchParams(search);
  return params.get("duckStage")==="godot"||params.get("godotStage")==="1";
}

export function resolveGodotStageCoat(search:string):GodotStageCoat{
  const params=new URLSearchParams(search);
  return params.get("coat")==="classic"?"classic":"star";
}

export function duckActionSpriteUrl(action:DuckAction):string{
  return `${SPRITE_BASE}/duck_${action}_f6_320x320.webp`;
}

export function buildTipsDirective(input:{
  lessonId:string;
  beatIndex:number;
  beat:TipsBeatLike;
  bgUrl:string;
  playing:boolean;
  restart:boolean;
  speaking:boolean;
  reducedMotion:boolean;
  coat:GodotStageCoat;
  pickedState:"none"|"correct"|"incorrect";
  customPlugin?:"morning-wake-up";
}):GodotTipsDirective{
  return {
    version:GODOT_STAGE_PROTOCOL_VERSION,
    mode:"tips",
    lessonId:input.lessonId,
    beatIndex:input.beatIndex,
    beatId:input.beat.id,
    playing:input.playing,
    restart:input.restart,
    speaking:input.speaking,
    reducedMotion:input.reducedMotion,
    coat:input.coat,
    bgUrl:input.bgUrl,
    duckAction:input.beat.duckAction,
    duckSpriteUrl:duckActionSpriteUrl(input.beat.duckAction),
    prop:input.beat.prop,
    pose:input.beat.pose,
    fx:input.beat.fx??"none",
    pickedState:input.pickedState,
    subtitleEn:input.beat.subtitleEn,
    subtitleZh:input.beat.subtitleZh,
    ...(input.customPlugin?{customPlugin:input.customPlugin}:{}),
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
