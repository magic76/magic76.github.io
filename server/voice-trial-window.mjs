/** Server-owned five-minute window; replacement credentials remain single-use. */
export const MAX_VOICE_REISSUES=2;
export async function readVoiceWindow(db,identity,now=Date.now()){
 const row=await db.prepare("SELECT window_id,deadline,ready,reissues FROM crew_guest_voice_windows WHERE identity=?").bind(identity).first();
 return row&&row.deadline>now?row:null;
}
export function resumableUntil(row,now=Date.now()){
 return row?.ready===1&&row.reissues<MAX_VOICE_REISSUES&&row.deadline>now+1000?row.deadline:0;
}
export async function beginVoiceWindow(db,identity,now=Date.now()){
 const id=crypto.randomUUID();
 // Concurrent requests must not debit two personal grants for one window.
 // A pending claim expires even if the Worker terminates during minting.
 const result=await db.prepare("INSERT INTO crew_guest_voice_windows(identity,window_id,deadline,ready,reissues) VALUES(?,?,?,0,0) ON CONFLICT(identity) DO UPDATE SET window_id=excluded.window_id,deadline=excluded.deadline,ready=0,reissues=0 WHERE crew_guest_voice_windows.deadline<=? OR (crew_guest_voice_windows.ready=1 AND crew_guest_voice_windows.reissues>=?)").bind(identity,id,now+60000,now,MAX_VOICE_REISSUES).run();
 return result.meta?.changes===1?id:null;
}
export async function publishVoiceWindow(db,identity,id,deadline){
 const result=await db.prepare("UPDATE crew_guest_voice_windows SET deadline=?,ready=1 WHERE identity=? AND window_id=? AND ready=0").bind(deadline,identity,id).run();
 return result.meta?.changes===1;
}
export async function abandonVoiceWindow(db,identity,id){
 await db.prepare("DELETE FROM crew_guest_voice_windows WHERE identity=? AND window_id=? AND ready=0").bind(identity,id).run();
}
export async function reserveVoiceReissue(db,identity,row,now=Date.now()){
 const result=await db.prepare("UPDATE crew_guest_voice_windows SET reissues=reissues+1 WHERE identity=? AND window_id=? AND ready=1 AND deadline>? AND reissues<?").bind(identity,row.window_id,now+1000,MAX_VOICE_REISSUES).run();
 return result.meta?.changes===1;
}
