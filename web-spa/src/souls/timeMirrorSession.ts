import type {Soul} from "./soulData";
import type {NativeLanguage} from "../teacher/teacherLocale";
export const INNER_MIRROR_OPENING="Begin speaking now. Follow the system’s ROLE-SPECIFIC OPENING. Give a complete, grounded explanation in the selected reply language without asking the user a question. End with a statement and wait for the user to choose the next topic.";

type MirrorSession={soul:Soul;system:string;mode:"self"|"time";replyLanguage:NativeLanguage;createdAt:number};
let pending:MirrorSession|null=null;
/** Memory-only handoff: no birth data, prompt, chart or transcript in history state or storage. */
export function stageTimeMirror(soul:Soul,system:string,mode:MirrorSession["mode"],replyLanguage:NativeLanguage){pending={soul,system,mode,replyLanguage,createdAt:Date.now()};}
export function readTimeMirror(id:unknown){
 return pending&&pending.soul.id===id&&Date.now()-pending.createdAt<60_000?pending:null;
}
export function clearTimeMirror(id:unknown){if(pending?.soul.id===id)pending=null;}
