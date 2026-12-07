export type MeterEvent={type:"active";deadlineMs:number;serverNowMs:number;reservedSeconds:number}|{type:"closing";reason:string}|{type:"settled";usedSeconds:number;balance?:unknown}|{type:"error";code:string};
export function isMeteredVoiceToken(token:unknown):boolean;
export function makeMeteredSocketFactory(options:{Socket:typeof WebSocket;endpoint:string;refresh:()=>void;arm?:typeof setTimeout;disarm?:typeof clearTimeout}):(token:string,onMeter?:(event:MeterEvent)=>void)=>WebSocket;
export function openMeteredGuestSocket(token:string,onMeter?:(event:MeterEvent)=>void):WebSocket;
export function meteredGuestOptions(token:string|undefined,onMeter?:(event:MeterEvent)=>void):{deps:{WebSocket:typeof WebSocket};connectTimeoutMs:number}|Record<string,never>;
