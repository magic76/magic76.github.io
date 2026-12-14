export type VoiceHistoryEvent={id:string;type:"topup"|"reserve"|"consume"|"release"|"refund"|"adjustment";deltaAvailableSeconds:number;deltaReservedSeconds:number;createdAt:number;expired?:boolean};
export function formatPaidVoiceTime(seconds:number,locale?:string):string;
export function visibleVoiceHistory(history:VoiceHistoryEvent[]):(VoiceHistoryEvent&{deltaSeconds:number})[];
export function groupVoiceHistory(history:VoiceHistoryEvent[],locale:string):{date:string;rows:(VoiceHistoryEvent&{deltaSeconds:number})[]}[];
