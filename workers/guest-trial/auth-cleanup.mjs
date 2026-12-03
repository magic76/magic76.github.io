/** Daily maintenance using the existing five-minute Worker cron. No payment or account deletes. */
const DAY_MS=86400000;
export function isAuthCleanupTime(at){
 if(!Number.isFinite(at))return false;
 const utc=new Date(at);
 return utc.getUTCHours()===17&&utc.getUTCMinutes()===0; // Taipei 01:00
}
export async function cleanupExpiredAuthData(db,at){
 if(!Number.isFinite(at))throw Error("Invalid cleanup time");
 const now=Math.floor(at/1000);
 const day=new Date(at+8*3600000-90*DAY_MS).toISOString().slice(0,10);
 const queries=[
  ["DELETE FROM crew_auth_sessions WHERE expires_at<=?",now],
  ["DELETE FROM crew_guest_text_sessions WHERE expires_at<=?",at],
  ["DELETE FROM crew_guest_voice_windows WHERE deadline<=?",at-3600000],
  ["DELETE FROM crew_guest_ticket_claims WHERE claimed_at<=?",now-7*86400],
  ["DELETE FROM crew_guest_text_usage WHERE day<?",day],
  ["DELETE FROM crew_guest_voice_usage WHERE day<?",day]
 ];
 await db.batch(queries.map(([sql,value])=>db.prepare(sql).bind(value)));
}
