// Only the relay's confirmed settlement at its own cutoff can trigger billing handoff.
export function canContinueMeteredVoice({source,limitClosing,confirmedSettlement,balance}){
 if(!limitClosing||!confirmedSettlement||!balance||balance.reservedSeconds!==0||!Number.isSafeInteger(balance.availableSeconds))return false;
 return source==="paid"?balance.availableSeconds>0:balance.status==="ready"&&balance.availableSeconds===0;
}

// Display only: never use a local countdown to authorize or settle a call.
export function paidRemainingTime(outside,segmentLeft){
 if(!Number.isSafeInteger(outside)||outside<0||!Number.isSafeInteger(segmentLeft)||segmentLeft<0)return null;
 const total=outside+segmentLeft;return Number.isSafeInteger(total)?total:null;
}
export function formatCallClock(seconds){
 const s=Number.isFinite(seconds)?Math.max(0,Math.floor(seconds)):0;
 const minutes=Math.floor(s/60),tail=String(s%60).padStart(2,"0");
 return minutes>=60?Math.floor(minutes/60)+":"+String(minutes%60).padStart(2,"0")+":"+tail:minutes+":"+tail;
}
