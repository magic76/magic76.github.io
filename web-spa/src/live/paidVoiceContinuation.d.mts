export function canContinueMeteredVoice(input:{source?:"paid";limitClosing:boolean;confirmedSettlement:boolean;balance:unknown}):boolean;

export function paidRemainingTime(outside:number|null,segmentLeft:number):number|null;
export function formatCallClock(seconds:number):string;
