import {readSessionToken,isSessionTokenFormat,findValidSession} from "./koolo-session.mjs";
import {freeVoiceRolloutBalance} from "./free-voice-meter.mjs";
/** Minimal server-side OAuth for Cloudflare Pages. Provider tokens are never stored. */
const ORIGIN="https://www.3sssi.com",NEW_ORIGIN="https://koolo.app",FORTUNE_ORIGIN="https://fortune.koolo.app",OAUTH="__Host-crew_oauth",SESSION="__Host-crew_session";
const LINK="__Host-crew_link";
const APP_CLIENTS=new Set(["com.crewpocket.teacher","com.crewpocket.teacher.dev"]),APP_GRANT_TTL=120;
const appProof=value=>typeof value==="string"&&value.length===43&&/^[A-Za-z0-9_-]{43}$/.test(value);
const TTL=30*86400,APP_PROVIDERS=["google","github","line"],PROVIDERS=APP_PROVIDERS,COOKIE="Path=/; Secure; HttpOnly; SameSite=Lax";
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
const go=(url,cookie)=>{const h=new Headers({"Location":url,"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY"});if(cookie)h.append("Set-Cookie",cookie);return new Response(null,{status:302,headers:h})};
const set=(name,value,age)=>name+"="+value+"; Max-Age="+age+"; "+COOKIE;
const read=(req,name)=>(req.headers.get("Cookie")||"").split(";").map(s=>s.trim()).find(s=>s.startsWith(name+"="))?.slice(name.length+1)||"";
const requestOrigin=req=>{const origin=new URL(req.url).origin;return origin===ORIGIN||origin===NEW_ORIGIN||origin===FORTUNE_ORIGIN?origin:null};
const lineWebOrigin=origin=>origin===NEW_ORIGIN||origin===FORTUNE_ORIGIN;
const validHost=req=>Boolean(requestOrigin(req));
const b64=b=>btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const digest=async s=>new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)));
const hash=async s=>Array.from(await digest(s),b=>b.toString(16).padStart(2,"0")).join("");
const equal=(a,b)=>typeof a==="string"&&typeof b==="string"&&a.length===b.length&&a.length>0&&Array.from(a).reduce((n,c,i)=>n|(c.charCodeAt(0)^b.charCodeAt(i)),0)===0;
const lineNonce=verifier=>hash("koolo-line-nonce-v1:"+verifier);
function creds(env,p){
 if(p==="line"){
  if(env?.CREW_AUTH_LINE_ENABLED!=="1")return null;
  const id=env.CREW_AUTH_LINE_CLIENT_ID,secret=env.CREW_AUTH_LINE_CLIENT_SECRET;
  return typeof id==="string"&&/^\d+$/.test(id.trim())&&typeof secret==="string"&&secret.trim()?{id:id.trim(),secret:secret.trim()}:null;
 }
 const provider=p==="google"?"GOOGLE":"GITHUB";
 // Accept both the already documented Crew names and the original setup
 // guide's GOOGLE_OAUTH_*/GITHUB_OAUTH_* secrets. Keep each pair together.
 for(const prefix of ["CREW_AUTH_"+provider,provider+"_OAUTH"]){
  const id=env?.[prefix+"_CLIENT_ID"],secret=env?.[prefix+"_CLIENT_SECRET"];
  if(typeof id==="string"&&id.trim()&&typeof secret==="string"&&secret.trim())
   return {id:id.trim(),secret:secret.trim()};
 }
 return null;
}
// A short-lived session token is derived server-side, never transmitted to
// either browser or app. The independently generated app PKCE verifier is
// required to reproduce its lookup hash; the provider credential is domain separated.
async function appGrantHash(secret,provider,client,code,challenge){
 const encoder=new TextEncoder();
 const key=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const message=encoder.encode(["koolo-native-handoff-v1",provider,client,code,challenge].join("\\0"));
 const token=b64(new Uint8Array(await crypto.subtle.sign("HMAC",key,message)));
 return hash(token);
}
function appReturn(headers,provider,client,challenge,code,status){
 const params=new URLSearchParams({provider,challenge,...(code?{code}:{status})});
 const query=params.toString().replaceAll("&","&amp;");
 const intent="intent://callback?"+query+"#Intent;scheme="+client+";package="+client+";end";
 const direct=client+"://callback?"+query;
 headers.set("Cache-Control","no-store");
 headers.set("Referrer-Policy","no-referrer");
 headers.set("X-Frame-Options","DENY");
 headers.set("X-Content-Type-Options","nosniff");
 headers.set("X-Robots-Tag","noindex, nofollow");
 headers.set("Content-Type","text/html; charset=utf-8");
 headers.set("Content-Security-Policy","default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; style-src 'unsafe-inline'");
 const title=code?"驗證完成 / Verified":status==="cancelled"?"已取消 / Cancelled":"驗證未完成 / Verification incomplete";
 // User-initiated links are required by browsers that block external-app redirects.
 // No third-party resources, scripts, session token or provider authorization code.
 return new Response('<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Koolo</title><style>body{font:system-ui, sans-serif;font-family:system-ui,sans-serif;margin:0;background:#faf9f6;color:#20252b;display:grid;min-height:100vh;place-items:center}main{padding:24px;max-width:420px;text-align:center}a{display:block;margin:16px auto;padding:14px;border-radius:14px;background:#504497;color:white;text-decoration:none}a.secondary{background:transparent;color:#504497;text-decoration:underline}</style></head><body><main><h1>Koolo</h1><h2>'+title+'</h2><p>請回到 App 繼續。<br>Return to the app to continue.</p><a href="'+intent+'">返回 Koolo App · Open Koolo</a><a class="secondary" href="'+direct+'">無法開啟？再試一次 · Try again</a></main></body></html>',{status:200,headers});
}
const callback=(p,origin=ORIGIN)=>origin+"/api/auth/"+p+"/callback";
const fail=(why,origin=ORIGIN)=>go(origin+"/account?auth_error="+why);
// Public diagnostic codes contain no credentials, account data, or provider errors.
const authStages=new Set(["state","token","profile","account","session"]);
const lineStageCodes={token:"L20",profile:"L30",account:"L40",session:"L50"};
// Only allow fixed, provider-neutral error identifiers. Never expose response bodies,
// OAuth codes, access tokens, or credentials to the browser or logs.
const oauthTokenReasons=new Set([
 "invalid_client","invalid_grant","invalid_request","unauthorized_client",
 "redirect_uri_mismatch","incorrect_client_credentials","bad_verification_code",
 "expired_token","unsupported_grant_type","provider_rejected","provider_unavailable",
 "provider_rate_limited","invalid_token_response","token_transport"
]);
const failStage=(bounce,provider,stage,tokenReason,lineStateCode)=>{
 const reason=stage==="token"&&oauthTokenReasons.has(tokenReason)?tokenReason:null;
 console.warn("crew_auth_callback_failure",{provider,stage,...(reason?{reason}:{})});
 return bounce("failed",stage,reason,lineStateCode);
};
export async function health({request,env}){
 if(!validHost(request))return json({error:"Not found"},404);
 const providers={google:Boolean(creds(env,"google")),github:Boolean(creds(env,"github")),...(lineWebOrigin(requestOrigin(request))&&creds(env,"line")?{line:true}:{})};
 const result={providers,database:{binding:Boolean(env?.CREW_AUTH_DB),tables:{}}};
 if(!env?.CREW_AUTH_DB)return json(result,503);
 let allReady=true;
 // Check the database actually bound to Pages, not just the D1 Console DB.
 for(const table of ["crew_auth_users","crew_auth_identities","crew_auth_sessions"]){
  try{
   await env.CREW_AUTH_DB.prepare("SELECT 1 FROM "+table+" LIMIT 1").first();
   result.database.tables[table]=true;
  }catch{
   result.database.tables[table]=false;
   allReady=false;
  }
 }
 return json(result,allReady?200:503);
}
export async function start({request,env},provider,linkSession=null){
 if(!validHost(request))return json({error:"Not found"},404);
 const origin=requestOrigin(request);
 const args=new URL(request.url).searchParams,client=args.get("app_client"),appChallenge=args.get("app_challenge");
 const wantsApp=args.has("app_client")||args.has("app_challenge");
 if(provider==="line"&&!lineWebOrigin(origin))return json({error:"Not found"},404);
 if(wantsApp&&(!APP_PROVIDERS.includes(provider)||origin!==NEW_ORIGIN||linkSession||!APP_CLIENTS.has(client)||!appProof(appChallenge)||args.getAll("app_client").length!==1||args.getAll("app_challenge").length!==1))return json({error:"Invalid app request"},400);
 const c=PROVIDERS.includes(provider)?creds(env,provider):null;
 if(!c||!env?.CREW_AUTH_DB)return wantsApp&&PROVIDERS.includes(provider)?appReturn(new Headers(),provider,client,appChallenge,null,"failed"):fail("unavailable",origin);
 const state=random(),verifier=random(),challenge=b64(await digest(verifier));
 const q=new URLSearchParams({client_id:c.id,redirect_uri:callback(provider,origin),state,response_type:"code",code_challenge:challenge,code_challenge_method:"S256"});
 if(provider==="google"){q.set("scope","openid email profile");if(linkSession||wantsApp)q.set("prompt","select_account");}
 if(provider==="line"){
  q.set("scope","openid profile");q.set("nonce",await lineNonce(verifier));
  // Keep installed-web login in its browser context instead of opening the LINE app.
  if(!linkSession&&args.get("pwa")==="1")q.set("disable_auto_login","true");
 }
 if(linkSession){
  try{
   const db=env.CREW_AUTH_DB,now=Math.floor(Date.now()/1000);
   await db.batch([
    db.prepare("DELETE FROM koolo_account_link_requests WHERE status<>'confirmed' AND expires_at<=?").bind(now),
    db.prepare("UPDATE koolo_account_link_requests SET status='cancelled' WHERE source_session_hash=? AND status IN ('pending','verified')").bind(linkSession.tokenHash),
    db.prepare("INSERT INTO koolo_account_link_requests(id,source_user_id,source_session_hash,provider,created_at,expires_at,status) VALUES(?,?,?,?,?,?,'pending')").bind(await hash(state),linkSession.user_id,linkSession.tokenHash,provider,now,now+600)
   ]);
  }catch{return go(origin+"/account?link=unavailable")}
 }
 const url=provider==="line"?"https://access.line.me/oauth2/v2.1/authorize":provider==="google"?"https://accounts.google.com/o/oauth2/v2/auth":"https://github.com/login/oauth/authorize";
 return go(url+"?"+q,set(OAUTH,state+"."+verifier+"."+provider+(linkSession?".link":wantsApp?".app."+(client.endsWith(".dev")?"dev":"release")+"."+appChallenge:""),600));
}
async function exchange(provider,c,code,verifier,origin=ORIGIN){
 const q=new URLSearchParams({client_id:c.id,client_secret:c.secret,code,redirect_uri:callback(provider,origin),code_verifier:verifier});
 if(provider!=="github")q.set("grant_type","authorization_code");
 const url=provider==="line"?"https://api.line.me/oauth2/v2.1/token":provider==="google"?"https://oauth2.googleapis.com/token":"https://github.com/login/oauth/access_token";
 let r;
 try{
  r=await fetch(url,{method:"POST",headers:{"Accept":"application/json","Content-Type":"application/x-www-form-urlencoded"},body:q,redirect:"manual"});
 }catch{return {token:null,reason:"token_transport"}}
 // Cloudflare supports only 'follow' and 'manual'. Never follow a provider
 // redirect with credentials or accept a token in a 3xx response body.
 if(r.status>=300&&r.status<400)return {token:null,reason:"provider_rejected"};
 let body;
 try{body=await r.json()}catch{return {token:null,reason:"invalid_token_response"}}
 if(provider==="line")
  return r.ok&&typeof body?.id_token==="string"&&body.id_token.length>0&&body.id_token.length<=8192?{token:body.id_token,reason:null}:{token:null,reason:r.ok?"invalid_token_response":"provider_rejected"};
 if(r.ok&&typeof body?.access_token==="string"&&body.access_token)
  return {token:body.access_token,reason:null};
 const known=typeof body?.error==="string"&&oauthTokenReasons.has(body.error)?body.error:null;
 return {token:null,reason:known||(r.status===429?"provider_rate_limited":r.status>=500?"provider_unavailable":r.ok?"invalid_token_response":"provider_rejected")};
}
async function lineProfile(idToken,clientId,verifier){
 const nonce=await lineNonce(verifier);
 const body=new URLSearchParams({id_token:idToken,client_id:clientId,nonce});
 const response=await fetch("https://api.line.me/oauth2/v2.1/verify",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json"},body,redirect:"manual"});
 if(!response.ok)return null;
 const claims=await response.json();
 if(!claims||claims.iss!=="https://access.line.me"||claims.aud!==clientId||!equal(claims.nonce,nonce)||
    !Number.isSafeInteger(claims.exp)||claims.exp<=Math.floor(Date.now()/1000)||typeof claims.sub!=="string"||!/^U[0-9a-f]{32}$/.test(claims.sub))return null;
 return {id:claims.sub,name:(typeof claims.name==="string"?claims.name.trim().slice(0,100):"")||"LINE",verifiedEmail:null};
}
async function profile(provider,token){
 const url=provider==="google"?"https://openidconnect.googleapis.com/v1/userinfo":"https://api.github.com/user";
 const r=await fetch(url,{headers:{"Authorization":"Bearer "+token,"Accept":"application/json",...(provider==="github"?{"User-Agent":"Crew-Web-Auth","X-GitHub-Api-Version":"2022-11-28"}:{})},redirect:"manual"});
 if(!r.ok)return null;
 const info=await r.json(),id=provider==="google"?info?.sub:info?.id;
 if(provider==="google"?(typeof id!=="string"||!id||id.length>180):(!Number.isSafeInteger(id)||id<=0))return null;
 return {id:String(id),name:String(info.name||info.login||"Crew member").trim().slice(0,100)||"Crew member",verifiedEmail:provider==="google"&&info.email_verified===true&&typeof info.email==="string"?info.email.trim().toLowerCase():null};
}
async function account(db,provider,p){
 let row=await db.prepare("SELECT user_id FROM crew_auth_identities WHERE provider=? AND provider_id=?").bind(provider,p.id).first();
 if(!row){
  const uid=crypto.randomUUID(),now=Math.floor(Date.now()/1000);
  await db.batch([
   db.prepare("INSERT INTO crew_auth_users(id,display_name,created_at) VALUES(?,?,?)").bind(uid,p.name,now),
   db.prepare("INSERT OR IGNORE INTO crew_auth_identities(provider,provider_id,user_id,created_at) VALUES(?,?,?,?)").bind(provider,p.id,uid,now)
  ]);
  row=await db.prepare("SELECT user_id FROM crew_auth_identities WHERE provider=? AND provider_id=?").bind(provider,p.id).first();
 }
 if(typeof row?.user_id!=="string")throw Error("Account unavailable");
 return row.user_id;
}
export async function callbackHandler({request,env},provider){
 if(!validHost(request))return json({error:"Not found"},404);
 const origin=requestOrigin(request);
 if(provider==="line"&&!lineWebOrigin(origin))return json({error:"Not found"},404);
 const h=new Headers({"Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY"});
 h.append("Set-Cookie",set(OAUTH,"",0));
 const args=new URL(request.url).searchParams,parts=read(request,OAUTH).split("."),code=args.get("code"),state=args.get("state");
 const linking=parts.length===4&&parts[3]==="link";
 const appClient=parts[4]==="release"?"com.crewpocket.teacher":parts[4]==="dev"?"com.crewpocket.teacher.dev":null;
 const app=parts.length===6&&parts[3]==="app"&&appClient&&appProof(parts[5])&&origin===NEW_ORIGIN&&parts[2]===provider&&APP_PROVIDERS.includes(provider)&&equal(parts[0],state)&&appProof(parts[1]);
 const bounce=(reason,stage,tokenReason,lineStateCode)=>{
  if(app)return appReturn(h,provider,appClient,parts[5],null,reason==="cancelled"?"cancelled":"failed");
  const dest=new URL(origin+"/account");
  dest.searchParams.set("auth_error",reason);
  if(authStages.has(stage))dest.searchParams.set("auth_stage",stage);
  const lineCode=provider==="line"&&(lineStateCode||lineStageCodes[stage]);
  if(lineCode)dest.searchParams.set("auth_diag",lineCode);
  if(stage==="token"&&oauthTokenReasons.has(tokenReason))
   dest.searchParams.set("auth_reason",tokenReason);
  h.set("Location",dest.toString());
  return new Response(null,{status:302,headers:h});
 };
 if((parts.length!==3&&!linking&&!app)||parts[2]!==provider||!PROVIDERS.includes(provider)||!equal(parts[0],state)||
    !/^[A-Za-z0-9_-]{43}$/.test(parts[1]||"")||!code||code.length>2048)
  return args.has("error")?bounce("cancelled"):failStage(bounce,provider,"state",null,
   !parts[0]?"L11":!equal(parts[0],state)?"L12":!code||code.length>2048?"L13":"L14");
 const c=creds(env,provider);
 if(!c||!env?.CREW_AUTH_DB)return bounce("unavailable");
 let stage="token";
 try{
  const exchangeResult=await exchange(provider,c,code,parts[1],origin);
  if(!exchangeResult.token)return failStage(bounce,provider,stage,exchangeResult.reason);
  stage="profile";
  const info=provider==="line"?await lineProfile(exchangeResult.token,c.id,parts[1]):await profile(provider,exchangeResult.token);
  if(!info)return failStage(bounce,provider,stage);
  stage="account";
  if(linking){
   const db=env.CREW_AUTH_DB,session=await linkOwner(request,db),id=await hash(state),now=Math.floor(Date.now()/1000);
   if(!session)return bounce("failed","state");
   const target=await db.prepare("SELECT user_id FROM crew_auth_identities WHERE provider=? AND provider_id=?").bind(provider,info.id).first();
   const result=await db.prepare("UPDATE koolo_account_link_requests SET target_provider_id=?,target_user_id=?,target_name=?,status='verified' WHERE id=? AND source_user_id=? AND source_session_hash=? AND provider=? AND status='pending' AND expires_at>?")
    .bind(info.id,target?.user_id??null,info.name,id,session.user_id,session.tokenHash,provider,now).run();
   if(result.meta?.changes!==1)return bounce("failed","state");
   h.set("Location",origin+"/account?link=review");h.append("Set-Cookie",set(LINK,state,600));
   return new Response(null,{status:302,headers:h});
  }
  const uid=await account(env.CREW_AUTH_DB,provider,info);
  if(provider==="google"&&info.verifiedEmail){
   // Only Google-verified email is eligible for admin access; never trust a client claim.
   try{
    await env.CREW_AUTH_DB.prepare("INSERT INTO crew_auth_verified_emails(provider,provider_id,email,verified_at) VALUES(?,?,?,?) ON CONFLICT(provider,provider_id) DO UPDATE SET email=excluded.email,verified_at=excluded.verified_at")
     .bind("google",info.id,info.verifiedEmail,Math.floor(Date.now()/1000)).run();
   }catch{/* Migration may not be applied yet; keep ordinary sign-in working, admin access stays denied. */}
  }
  stage="session";
  if(app){
   const grant=random(),now=Math.floor(Date.now()/1000);
   const tokenHash=await appGrantHash(c.secret,provider,appClient,grant,parts[5]);
   // Reuse the existing session table and expiry; this server-only token has
   // no browser cookie and no provider marker until the one-time rotation.
   await env.CREW_AUTH_DB.prepare("INSERT INTO crew_auth_sessions(token_hash,user_id,created_at,expires_at) VALUES(?,?,?,?)")
    .bind(tokenHash,uid,now,now+APP_GRANT_TTL).run();
   return appReturn(h,provider,appClient,parts[5],grant,null);
  }
  const session=random(),now=Math.floor(Date.now()/1000);
  const sessionHash=await hash(session);
  const createSession=env.CREW_AUTH_DB.prepare("INSERT INTO crew_auth_sessions(token_hash,user_id,created_at,expires_at) VALUES(?,?,?,?)").bind(sessionHash,uid,now,now+TTL);
  const markProvider=()=>env.CREW_AUTH_DB.prepare("INSERT INTO crew_auth_session_providers(token_hash,provider) VALUES(?,?)").bind(sessionHash,provider);
  if(provider==="line")await env.CREW_AUTH_DB.batch([createSession,markProvider()]);
  else{
   await createSession.run();
   try{await markProvider().run()}catch{/* Preserve pre-migration Google/GitHub compatibility. */}
  }
  h.set("Location",origin+"/account");h.append("Set-Cookie",set(SESSION,session,TTL));
  return new Response(null,{status:302,headers:h});
 }catch{return failStage(bounce,provider,stage)}
}
/** Native-only POST: no web form or cross-origin script can set the required header.
 * The header is not authentication; the one-time grant + PKCE verifier are.
 * Rotate the original token hash in one SQL statement to prevent concurrent replay.
 */
export async function appExchange({request,env},provider){
 if(requestOrigin(request)!==NEW_ORIGIN)return json({error:"Not found"},404);
 if(request.method!=="POST"||request.headers.get("X-Koolo-App-Exchange")!=="1"||request.headers.has("Origin")||request.headers.get("Sec-Fetch-Site")==="cross-site")return json({error:"Origin rejected"},403);
 if(!APP_PROVIDERS.includes(provider)||!request.headers.get("Content-Type")?.startsWith("application/x-www-form-urlencoded"))return json({error:"Invalid app request"},400);
 const c=creds(env,provider),db=env?.CREW_AUTH_DB;
 if(!c||!db)return json({error:"Sign-in unavailable"},503);
 try{
  const size=Number(request.headers.get("Content-Length")||0);
  if(size>512)return json({error:"Invalid app request"},400);
  const body=await request.text();
  if(body.length>512)return json({error:"Invalid app request"},400);
  const form=new URLSearchParams(body),client=form.get("app_client"),code=form.get("code"),verifier=form.get("verifier");
  if(!APP_CLIENTS.has(client)||!appProof(code)||!appProof(verifier)||[...form].length!==3)return json({error:"Invalid app request"},400);
  const challenge=b64(await digest(verifier)),oldHash=await appGrantHash(c.secret,provider,client,code,challenge);
  const session=random(),newHash=await hash(session),now=Math.floor(Date.now()/1000);
  const row=await db.prepare("UPDATE crew_auth_sessions SET token_hash=?,created_at=?,expires_at=? WHERE token_hash=? AND expires_at>? RETURNING user_id")
   .bind(newHash,now,now+TTL,oldHash,now).first();
  if(typeof row?.user_id!=="string")return json({error:"Sign-in expired or invalid"},401);
  try{await db.prepare("INSERT INTO crew_auth_session_providers(token_hash,provider) VALUES(?,?)").bind(newHash,provider).run()}catch{/* Preserve the existing fail-closed linked admin policy. */}
  const result=json({ok:true});
  result.headers.append("Set-Cookie",set(SESSION,session,TTL));
  return result;
 }catch{return json({error:"Sign-in unavailable"},503)}
}
export async function sessionInfo({request,env}){
 if(!validHost(request))return json({error:"Not found"},404);
 const providers={google:Boolean(creds(env,"google")),github:Boolean(creds(env,"github")),...(lineWebOrigin(requestOrigin(request))&&creds(env,"line")?{line:true}:{})};
 if(!env?.CREW_AUTH_DB||(!providers.google&&!providers.github&&!providers.line))return json({enabled:false,providers:{google:false,github:false},user:null});
 const token=read(request,SESSION);let user=null;
 if(/^[A-Za-z0-9_-]{43}$/.test(token)){
  try{
   const row=await env.CREW_AUTH_DB.prepare("SELECT u.id AS id,u.display_name AS name,i.provider AS provider FROM crew_auth_sessions s JOIN crew_auth_users u ON u.id=s.user_id JOIN crew_auth_identities i ON i.user_id=u.id WHERE s.token_hash=? AND s.expires_at>? ORDER BY i.created_at ASC LIMIT 1")
    .bind(await hash(token),Math.floor(Date.now()/1000)).first();
   if(row&&typeof row.id==="string"&&typeof row.name==="string"){
    user={id:row.id,name:row.name,provider:row.provider};
    try{const marker=await env.CREW_AUTH_DB.prepare("SELECT provider FROM crew_auth_session_providers WHERE token_hash=?").bind(await hash(token)).first();if(PROVIDERS.includes(marker?.provider))user.provider=marker.provider}catch{/* pre-migration session */}
   }
  }catch{return json({enabled:false,providers:{google:false,github:false},user:null},503)}
 }
 let textTrial=null;
 if(user){
  try{
   const policy=await env.CREW_AUTH_DB.prepare("SELECT id FROM crew_free_quota_policy WHERE id=1").first();
   if(policy){
    const day=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
    const usage=await env.CREW_AUTH_DB.prepare("SELECT used FROM crew_guest_text_usage WHERE visitor_hash=? AND day=?").bind("member:"+user.id,day).first();
    textTrial={used:Math.max(0,Math.min(50,Number(usage?.used)||0)),limit:50};
   }
  }catch{/* No quota schema yet; do not invent a balance. */}
 }
 let freeVoiceTime=null;
 if(user){
  const value=await freeVoiceRolloutBalance({db:env.CREW_AUTH_DB,identity:"member:"+user.id});
  if(value.status==="ready")freeVoiceTime=value;
 }
 return json({enabled:true,providers,user,...(textTrial?{textTrial}:{}),...(freeVoiceTime?{freeVoiceTime}:{})});
}
export async function logout({request,env}){
 if(!validHost(request))return json({error:"Not found"},404);
 if(request.headers.get("Origin")!==requestOrigin(request)||request.headers.get("Sec-Fetch-Site")==="cross-site")return json({error:"Origin rejected"},403);
 const token=read(request,SESSION);
 if(env?.CREW_AUTH_DB&&/^[A-Za-z0-9_-]{43}$/.test(token)){
  try{await env.CREW_AUTH_DB.prepare("DELETE FROM crew_auth_sessions WHERE token_hash=?").bind(await hash(token)).run()}
  catch{return json({error:"Sign-out failed"},503)}
 }
 const r=json({ok:true});r.headers.append("Set-Cookie",set(SESSION,"",0));r.headers.append("Set-Cookie",set(LINK,"",0));return r;
}

async function linkOwner(request,db){
 const raw=readSessionToken(request);
 if(!db||!isSessionTokenFormat(raw))return null;
 const session=await findValidSession(db,raw);
 return session?{user_id:session.userId,tokenHash:session.tokenHash}:null;
}
const linkOrigin=request=>validHost(request)&&request.headers.get("Origin")===requestOrigin(request)&&request.headers.get("Sec-Fetch-Site")!=="cross-site";
const linkBack=(request,status,clear=false)=>go(requestOrigin(request)+"/account?link="+status,clear?set(LINK,"",0):undefined);
export async function linkInfo({request,env}){
 if(!validHost(request))return json({error:"Not found"},404);
 try{
  const db=env.CREW_AUTH_DB,owner=await linkOwner(request,db);
  if(!owner)return json({error:"Sign-in required"},401);
  // Check migration availability even before a pending flow exists.
  const challenge=read(request,LINK),id=/^[A-Za-z0-9_-]{43}$/.test(challenge)?await hash(challenge):"";
  const pending=await db.prepare("SELECT provider,target_name,target_user_id FROM koolo_account_link_requests WHERE id=? AND source_user_id=? AND source_session_hash=? AND status='verified' AND expires_at>?").bind(id,owner.user_id,owner.tokenHash,Math.floor(Date.now()/1000)).first();
  const rows=await db.prepare("SELECT provider FROM crew_auth_identities WHERE user_id=? ORDER BY provider").bind(owner.user_id).all();
  return json({providers:rows.results.map(row=>row.provider),pending:pending?{provider:pending.provider,name:pending.target_name,merge:Boolean(pending.target_user_id)}:null});
 }catch{return json({error:"Linking unavailable"},503)}
}
export async function linkStart({request,env}){
 if(!linkOrigin(request))return json({error:"Origin rejected"},403);
 try{
  const form=await request.formData(),provider=form.get("provider");
  if(!PROVIDERS.includes(provider))return json({error:"Invalid provider"},400);
  const db=env.CREW_AUTH_DB,owner=await linkOwner(request,db);
  if(!owner)return json({error:"Sign-in required"},401);
  const existing=await db.prepare("SELECT provider FROM crew_auth_identities WHERE user_id=? AND provider=?").bind(owner.user_id,provider).first();
  if(existing)return linkBack(request,"already");
  return start({request,env},provider,owner);
 }catch{return linkBack(request,"unavailable")}
}
export async function linkConfirm({request,env}){
 if(!linkOrigin(request))return json({error:"Origin rejected"},403);
 try{
  const db=env.CREW_AUTH_DB,owner=await linkOwner(request,db),challenge=read(request,LINK);
  if(!owner||!/^[A-Za-z0-9_-]{43}$/.test(challenge))return linkBack(request,"expired",true);
  const form=await request.formData(),action=form.get("action");
  if(action!=="confirm"&&action!=="cancel")return json({error:"Invalid action"},400);
  const result=await db.prepare("UPDATE koolo_account_link_requests SET status=? WHERE id=? AND source_user_id=? AND source_session_hash=? AND status='verified' AND expires_at>?")
   .bind(action==="confirm"?"merging":"cancelled",await hash(challenge),owner.user_id,owner.tokenHash,Math.floor(Date.now()/1000)).run();
  return linkBack(request,result.meta?.changes===1?(action==="confirm"?"done":"cancelled"):"expired",true);
 }catch(error){
  // The trigger aborts the entire transaction; never expose SQL/provider details.
  return linkBack(request,String(error?.message||"").includes("link_busy")?"busy":"failed");
 }
}
