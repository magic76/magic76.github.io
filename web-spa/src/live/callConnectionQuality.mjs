// Passive, content-free samples. No transport writes, timers, network requests or recovery actions.
/** @typedef {"healthy"|"unstable"|"poor"|"disconnected"|"recovered"|"slow"} CallConnectionHint */
export function createCallQualityMonitor(){
 let connected=false,bad=0,good=0;
 /** @type {CallConnectionHint} */
 let hint="healthy";
 /**
  * @param {{socketState:number|null,online:boolean|null,bufferedBytes:number,pendingReplyAgoMs:number|null,lastServerEventAgoMs:number|null}} snapshot
  * @param {boolean} ready
  * @param {number} [rtt]
  * @returns {CallConnectionHint}
  */
 return function sample(snapshot,ready,rtt=0){
  /** @type {CallConnectionHint} */
  let candidate="healthy";
  if(ready&&snapshot.socketState===1)connected=true;
  if(snapshot.online===false||(connected&&snapshot.socketState!==1)){
   bad=0;good=0;hint="disconnected";return hint;
  }
  // An initial handshake or an incomplete reconnect is not proof of recovery.
  if(!ready||snapshot.socketState!==1)return hint;
  if(snapshot.bufferedBytes>=262144||rtt>=1500)candidate="poor";
  else if(snapshot.bufferedBytes>=65536||rtt>=500)candidate="unstable";
  else if(snapshot.pendingReplyAgoMs!==null&&snapshot.lastServerEventAgoMs!==null&&snapshot.pendingReplyAgoMs>=8000&&snapshot.lastServerEventAgoMs>=8000)candidate="slow";
  if(candidate==="poor"||candidate==="unstable"){
   good=0;bad++;
   if(bad>=2)hint=candidate;
   return hint;
  }
  bad=0;
  if(candidate==="slow"){
   good=0;
   if(hint==="healthy"||hint==="recovered"||hint==="slow")hint="slow";
   return hint;
  }
  if(hint==="unstable"||hint==="poor"||hint==="disconnected"){
   if(++good>=3){hint="recovered";good=0}
  }else{hint="healthy";good=0}
  return hint;
 };
}
