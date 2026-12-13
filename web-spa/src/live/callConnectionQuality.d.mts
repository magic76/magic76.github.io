import type {LiveHealthSnapshot} from "../lib/runtime";

export type CallConnectionHint="healthy"|"unstable"|"poor"|"disconnected"|"recovered"|"slow";
type CallQualitySnapshot=Pick<LiveHealthSnapshot,"socketState"|"online"|"bufferedBytes"|"pendingReplyAgoMs"|"lastServerEventAgoMs">;
export function createCallQualityMonitor():(snapshot:CallQualitySnapshot,ready:boolean,rtt?:number)=>CallConnectionHint;
