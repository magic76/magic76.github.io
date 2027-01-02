import type {PairAlignment,WordAlignment} from '../../../tools/phoneme-lab/alignment.mjs';
export type PhonemeModel='compact'|'large';
export type PhonemeResult={phones:string[];confidence:number[];ms:number;alignment?:PairAlignment;wordAlignment?:WordAlignment;alignmentMs?:number};
type Reply={id:number;ok?:boolean;error?:string;progress?:number;total?:number;stage?:string;source?:string;ms?:number;phones?:string[];confidence?:number[];alignment?:PairAlignment;wordAlignment?:WordAlignment;alignmentMs?:number};
export class PhonemeEngine{
 private worker:Worker|null=null;
 private nextId=0;
 private pending=new Map<number,{resolve:(r:Reply)=>void;reject:(e:Error)=>void;progress?:(r:Reply)=>void}>();
 private start(){
  if(this.worker)return;
  const worker=new Worker(new URL('./phonemeEngine.worker.ts',import.meta.url),{type:'module'});
  worker.onmessage=(event:MessageEvent<Reply>)=>{const message=event.data,p=this.pending.get(message.id);if(!p)return;if(!message.ok&&!message.error){p.progress?.(message);return}this.pending.delete(message.id);if(message.error)p.reject(Error(message.error));else p.resolve(message)};
  worker.onerror=()=>{this.dispose()};this.worker=worker;
 }
 private request(type:'load'|'run'|'clear',model:PhonemeModel,pcm?:Int16Array,progress?:(r:Reply)=>void,target?:string,carrier?:boolean,expectedPhones?:string[]){
  this.start();const id=++this.nextId;
  return new Promise<Reply>((resolve,reject)=>{this.pending.set(id,{resolve,reject,progress});this.worker!.postMessage({id,type,model,pcm,target,carrier,expectedPhones})});
 }
 async load(model:PhonemeModel,progress?:(r:Reply)=>void){return this.request('load',model,undefined,progress)}
 async analyze(model:PhonemeModel,pcm:Int16Array,target?:string,carrier?:boolean,expectedPhones?:string[]):Promise<PhonemeResult>{const r=await this.request('run',model,pcm,undefined,target,carrier,expectedPhones);if(!r.phones||!r.confidence||r.ms===undefined)throw Error('模型結果不完整');return {phones:r.phones,confidence:r.confidence,ms:r.ms,alignment:r.alignment,wordAlignment:r.wordAlignment,alignmentMs:r.alignmentMs}}
 async clear(){await this.request('clear','compact');this.dispose()}
 dispose(){this.worker?.terminate();this.worker=null;for(const p of this.pending.values())p.reject(Error('辨音已停止'));this.pending.clear()}
}
