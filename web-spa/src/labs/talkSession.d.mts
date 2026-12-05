import type {Round} from "./guidedTalk.mjs";
export const LIMIT_MS:number;
export const MAX_TURNS:number;
export const MODELS:readonly string[];
export type Role={kind:"teacher"|"friend";name:string;voice:string;personality:string};
export type ScenePlan={context:string;steps:{actor:number;instruction:string}[]};
export class TalkSession {
 constructor(options:{key:string;model:string;roles:[Role,Role]|[Role,Role,Role];topic:string;guided?:boolean;listening?:boolean;scenario?:string;debate?:string;customTopic?:string;limitMs?:number;scene?:ScenePlan},deps:{
  now:()=>number;
  timer:(fn:()=>void,ms:number)=>number;
  clear:(id:number|undefined)=>void;
  socket:(key:string,model:string,index:number)=>WebSocket;
  state:(state:"connecting"|"talking"|"waiting"|"recording"|"interrupting",speaker:number)=>void;
  connection:(index:number,ready:boolean)=>void;
  transcript:(speaker:number,text:string)=>void;
  play:(samples:Int16Array)=>void;
  turn:(speaker:number,text:string,count:number)=>void;
  finished:(reason:string,drain:boolean)=>void;
  playbackDelay?:()=>number;
  cutPlayback?:()=>void;
  interruptedTranscript?:(speaker:number,text:string)=>void;
  prompt?:(round:Round|null,index:number,total:number)=>void;
  learner?:(text:string)=>void;
  voiceExchange?:()=>void;
  cancelCapture?:()=>void;
 });
 start():void;
 requestLearnerTurn():boolean;
 holdLearner():boolean;
 cancelLearner():void;
 skipLearner():void;
 submitText(text:string):boolean;
 submitInterruptionText(text:string):boolean;
 submitAudio(samples:Int16Array):boolean;
 stop(reason?:string,drain?:boolean):void;
}
