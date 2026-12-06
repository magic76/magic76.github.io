// Shared pure segment arithmetic. A browser clock is for rehearsal/UI only;
// production entitlement and accounting must be owned by the server.
export const VOICE_SEGMENT_SECONDS=600;
export function segmentSeconds(balance,requested=VOICE_SEGMENT_SECONDS){
 if(!Number.isSafeInteger(balance)||balance<0||!Number.isSafeInteger(requested)||requested<5||requested>VOICE_SEGMENT_SECONDS)return 0;
 return Math.min(balance,requested);
}
export function segmentElapsed(startedAt,now,limit){
 if(startedAt===null||!Number.isFinite(startedAt)||!Number.isFinite(now))return 0;
 return Math.min(limit,Math.max(0,Math.floor((now-startedAt)/1000)));
}
export function segmentSettlement(balance,limit,startedAt,now){
 const used=segmentElapsed(startedAt,now,limit);
 return {used,remaining:balance-used,released:limit-used};
}
export function continuationContext(turns){
 return JSON.stringify(turns.slice(-5).map(turn=>({input:(turn.input||"").slice(-600),output:(turn.output||"").slice(-1000)})));
}

// A deliberate deadline is the only automatic continuation trigger. Errors,
// idle timeout and manual hangup always require another explicit start.
export const VOICE_IDLE_SECONDS=300;
export function shouldAutoContinue(enabled,reason,remaining){
 return enabled===true&&reason==="limit"&&Number.isSafeInteger(remaining)&&remaining>0;
}
export function idleExpired(lastActivityAt,now,enabled=true){
 return enabled===true&&Number.isFinite(lastActivityAt)&&Number.isFinite(now)&&now-lastActivityAt>=VOICE_IDLE_SECONDS*1000;
}
