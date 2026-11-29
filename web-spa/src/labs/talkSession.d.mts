export const LIMIT_MS:number;
export const MAX_TURNS:number;
export const MODELS:readonly string[];
export type Role={kind:"teacher"|"friend";name:string;voice:string;personality:string};
export type Mode="audio"|"text";
export class TalkSession {
 constructor(options:{key:string;model:string;roles:[Role,Role];topic:string;mode:Mode},deps:{
  now:()=>number;
  timer:(fn:()=>void,ms:number)=>number;
  clear:(id:number|undefined)=>void;
  socket:(key:string,model:string)=>WebSocket;
  state:(state:"connecting"|"talking",speaker:number)=>void;
  connection:(index:number,ready:boolean)=>void;
  transcript:(speaker:number,text:string)=>void;
  play:(samples:Int16Array)=>void;
  turn:(speaker:number,text:string,count:number)=>void;
  finished:(reason:string,drain:boolean)=>void;
 });
 start():void;
 stop(reason?:string,drain?:boolean):void;
}
