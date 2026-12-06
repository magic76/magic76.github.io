export const VOICE_SEGMENT_SECONDS:600;
export function segmentSeconds(balance:number,requested?:number):number;
export function segmentElapsed(startedAt:number|null,now:number,limit:number):number;
export function segmentSettlement(balance:number,limit:number,startedAt:number|null,now:number):{used:number;remaining:number;released:number};
export function continuationContext(turns:ReadonlyArray<{input?:string;output?:string}>):string;
