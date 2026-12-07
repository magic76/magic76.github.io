// Only the relay's confirmed settlement at its own cutoff can trigger billing handoff.
export function canContinueMeteredVoice({source,limitClosing,confirmedSettlement,balance}){
 if(!limitClosing||!confirmedSettlement||!balance||balance.reservedSeconds!==0||!Number.isSafeInteger(balance.availableSeconds))return false;
 return source==="paid"?balance.availableSeconds>0:balance.status==="ready"&&balance.availableSeconds===0;
}
