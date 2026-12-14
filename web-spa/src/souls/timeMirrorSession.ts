import type {Soul} from "./soulData";
type MirrorSession={soul:Soul;system:string;createdAt:number};
let pending:MirrorSession|null=null;
/** Memory-only handoff: no birth data, prompt, chart or transcript in history state or storage. */
export function stageTimeMirror(soul:Soul,system:string){pending={soul,system,createdAt:Date.now()};}
export function readTimeMirror(id:unknown){
 return pending&&pending.soul.id===id&&Date.now()-pending.createdAt<60_000?pending:null;
}
export function clearTimeMirror(id:unknown){if(pending?.soul.id===id)pending=null;}
