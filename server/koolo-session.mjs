/** Shared valid-session lookup for Koolo member entrances.
 * Origin, method, entitlement and error-response rules stay with each caller;
 * this module only parses the session cookie, validates its shape, hashes the
 * token and runs the one valid-session query. It never builds a Response.
 */
const SESSION_COOKIE="__Host-crew_session";
const SESSION_TOKEN=/^[A-Za-z0-9_-]{43}$/;
const SESSION_SQL="SELECT user_id FROM crew_auth_sessions WHERE token_hash=? AND expires_at>?";
export function readSessionToken(request){
 return (request.headers.get("Cookie")||"").split(";").map(part=>part.trim())
  .find(part=>part.startsWith(SESSION_COOKIE+"="))?.slice(SESSION_COOKIE.length+1)||"";
}
export function isSessionTokenFormat(token){return SESSION_TOKEN.test(token)}
export async function hashSessionToken(token){
 return [...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token)))]
  .map(byte=>byte.toString(16).padStart(2,"0")).join("");
}
export async function findValidSession(db,token){
 const tokenHash=await hashSessionToken(token);
 const row=await db.prepare(SESSION_SQL).bind(tokenHash,Math.floor(Date.now()/1000)).first();
 return typeof row?.user_id==="string"?{userId:row.user_id,tokenHash}:null;
}
