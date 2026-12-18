/**
 * Read-only private usage summary.
 * Requires a valid Cloudflare Access JWT, the expected AUD and an email allowlist.
 * A public deployment or forged Cf-Access-Jwt-Assertion header cannot bypass verification.
 */
type Context={request:Request;env:{
  CREW_USAGE_ACCESS_ISS?:string;CREW_USAGE_ACCESS_AUD?:string;
  CREW_USAGE_ADMIN_EMAIL?:string;CREW_USAGE_ACCOUNT_ID?:string;CREW_USAGE_SQL_TOKEN?:string;
  CREW_FEEDBACK_DB?:FeedbackDb;CREW_AUTH_DB?:FeedbackDb;KOOLO_ADMIN_EMAILS?:string;
}};
const respond=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{
 "Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"
}});
function decode(value:string){
 const raw=atob(value.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(value.length/4)*4,"="));
 return Uint8Array.from(raw,x=>x.charCodeAt(0));
}
async function verifyKooloAdmin(request:Request,env:Context["env"]):Promise<boolean>{
 const allow=new Set((env.KOOLO_ADMIN_EMAILS||"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean));
 if(!allow.size||!env.CREW_AUTH_DB)return false;
 const origin=new URL(request.url).origin;
 if(origin!=="https://koolo.app"&&origin!=="https://www.3sssi.com")return false;
 const token=(request.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("__Host-crew_session="))?.slice("__Host-crew_session=".length)||"";
 if(!/^[A-Za-z0-9_-]{43}$/.test(token))return false;
 try{
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,"0")).join("");
  const row=await env.CREW_AUTH_DB.prepare("SELECT v.email AS email,EXISTS(SELECT 1 FROM crew_auth_identities j WHERE j.user_id=s.user_id AND j.provider<>'google') AS linked FROM crew_auth_sessions s JOIN crew_auth_identities i ON i.user_id=s.user_id AND i.provider='google' JOIN crew_auth_verified_emails v ON v.provider=i.provider AND v.provider_id=i.provider_id WHERE s.token_hash=? AND s.expires_at>? LIMIT 1")
   .bind(hash,Math.floor(Date.now()/1000)).first<{email:string;linked?:number}>();
  if(typeof row?.email!=="string"||!allow.has(row.email.toLowerCase()))return false;
  if(row.linked){
   const marker=await env.CREW_AUTH_DB.prepare("SELECT provider FROM crew_auth_session_providers WHERE token_hash=?").bind(hash).first<{provider:string}>();
   return marker?.provider==="google";
  }
  return true;
 }catch{return false}
}
export async function verifyAccess(request:Request,env:Context["env"]):Promise<boolean>{
 if(await verifyKooloAdmin(request,env))return true;
 const issuer=env.CREW_USAGE_ACCESS_ISS?.replace(/\/+$/,"");
 const aud=env.CREW_USAGE_ACCESS_AUD,email=env.CREW_USAGE_ADMIN_EMAIL?.toLowerCase();
 if(!issuer||!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)||!aud||!email)return false;
 const token=request.headers.get("cf-access-jwt-assertion");
 if(!token||token.length>16000)return false;
 const parts=token.split(".");
 if(parts.length!==3)return false;
 try{
  const header=JSON.parse(new TextDecoder().decode(decode(parts[0])));
  const payload=JSON.parse(new TextDecoder().decode(decode(parts[1])));
  if(header.alg!=="RS256"||typeof header.kid!=="string"||
     payload.iss!==issuer||!Array.isArray(payload.aud)||!payload.aud.includes(aud)||
     String(payload.email||"").toLowerCase()!==email||
     typeof payload.exp!=="number"||payload.exp<=Date.now()/1000||
     (typeof payload.nbf==="number"&&payload.nbf>Date.now()/1000))return false;
  const keysResponse=await fetch(issuer+"/cdn-cgi/access/certs");
  if(!keysResponse.ok)return false;
  const keys=await keysResponse.json() as {keys?:Array<JsonWebKey&{kid?:string}>};
  const jwk=keys.keys?.find(k=>k.kid===header.kid&&k.kty==="RSA");
  if(!jwk)return false;
  const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  return crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,decode(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1]));
 }catch{return false}
}
type Row={day?:string;event?:string;detail?:string;platform?:string;count?:number|string;users?:number|string;at?:string;mode?:string;orderNo?:string;audience?:string;amountTwd?:number|string;browsers?:number|string;memberId?:string};
function taipeiReportDay(at=Date.now()){return new Date(at+8*3600000).toISOString().slice(0,10)}
function offsetReportDay(day:string,offset:number){
 return new Date(Date.parse(day+"T00:00:00Z")+offset*86400000).toISOString().slice(0,10);
}
/** D1/D7 are exact calendar-day cohorts, built from aggregate distinct-UUID counts. */
function retentionSummary(rows:Row[],days:number,today=taipeiReportDay()){
 const counts=new Map<string,number>();
 for(const row of rows){
  const day=String(row.day||""),event=String(row.event||"");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!["retention_cohort_started","retention_d1_returned","retention_d7_returned"].includes(event))continue;
  counts.set(day+":"+event,Number(row.users)||0);
 }
 const count=(day:string,event:string)=>counts.get(day+":"+event)||0;
 const result={d1:{eligible:0,returned:0},d7:{eligible:0,returned:0}};
 // The return window uses the last N complete Taipei dates, excluding today.
 for(let ago=1;ago<=days;ago++){
  const returnDay=offsetReportDay(today,-ago);
  result.d1.eligible+=count(offsetReportDay(returnDay,-1),"retention_cohort_started");
  result.d1.returned+=count(returnDay,"retention_d1_returned");
  result.d7.eligible+=count(offsetReportDay(returnDay,-7),"retention_cohort_started");
  result.d7.returned+=count(returnDay,"retention_d7_returned");
 }
 return result;
}
async function sql(env:Context["env"],query:string){
 const url="https://api.cloudflare.com/client/v4/accounts/"+env.CREW_USAGE_ACCOUNT_ID+"/analytics_engine/sql";
 const reply=await fetch(url,{method:"POST",headers:{
  "Authorization":"Bearer "+env.CREW_USAGE_SQL_TOKEN,
  "Content-Type":"text/plain"
 },body:query});
 if(!reply.ok)throw new Error("Query failed: "+reply.status);
 const result=await reply.json() as {data?:Row[]};
 if(!Array.isArray(result.data))throw new Error("Invalid query response");
 return result.data;
}

/** Only anonymous per-browser counts are queried; no identifiers leave the report. */
export async function voiceFrequency(env:Context["env"],bound:string,events:string){
 try{
  const rows=await sql(env,"SELECT SUM(_sample_interval) AS count FROM crew_usage WHERE "+bound+" AND blob1 IN ("+events+") GROUP BY index1 LIMIT 10000");
  if(rows.length>=10000)return null; // Do not present a truncated distribution.
  const buckets=[0,0,0,0,0];
  for(const row of rows){
   const raw=row.count;
   if(typeof raw!=="number"&&(typeof raw!=="string"||!/^\d+$/.test(raw)))return null;
   const count=Number(raw);
   if(!Number.isSafeInteger(count)||count<1)return null;
   buckets[count===1?0:count===2?1:count<=5?2:count<=10?3:4]++;
  }
  return buckets;
 }catch{return null}
}

/** Historical series ends at the canonical event's merge (UTC); never mix the two definitions. */
export async function legacyVoiceFrequency(env:Context["env"],bound:string){
 const historical=bound+" AND timestamp < toDateTime('2026-12-05 04:31:07')";
 const [teacherFriend,guestVoice]=await Promise.all([
  voiceFrequency(env,historical,"'teacher_conversation','friend_conversation'"),
  voiceFrequency(env,historical,"'guest_trial_voice_exchange'")
 ]);
 return {teacherFriend,guestVoice};
}

/** WAL is independent of the dashboard's rolling 7/30-day filter. */
export async function weeklyActiveLearners(env:Context["env"],today=taipeiReportDay()){
 const start=offsetReportDay(today,-7),end=offsetReportDay(today,-1);
 const localDay="formatDateTime(timestamp, '%Y-%m-%d', 'Asia/Taipei')";
 // Only verified learning proxies; the teacher event requires a two-sided exchange.
 // Explicit quiz details prevent future non-learning quizzes from silently entering WAL.
 const learning="(blob1 IN ('teacher_conversation','vocabulary_practice') OR (blob1 = 'seo_quiz_completed' AND blob3 IN ('ed_ending','travel_english')))";
 try{
  const rows=await sql(env,"SELECT COUNT(DISTINCT blob2) AS users FROM crew_usage WHERE "+localDay+" >= '"+start+"' AND "+localDay+" < '"+today+"' AND "+learning);
  const raw=rows[0]?.users;
  if((typeof raw!=="number"&&(typeof raw!=="string"||!/^\d+$/.test(raw)))||!Number.isSafeInteger(Number(raw))||Number(raw)<0)return null;
  return {start,end,users:Number(raw)};
 }catch{return null}
}

/** Owner inbox shares this EXACT Cloudflare Access-protected report path and JWT verifier.
 * Avoid a new public /api/* data endpoint or a second Zero Trust application/AUD.
 */
type FeedbackStatement={
 bind(...values:(string|number)[]):FeedbackStatement;
 run():Promise<{success:boolean;meta?:{changes?:number}}>;
 all<T>():Promise<{success:boolean;results:T[]}>;
 first<T>():Promise<T|null>;
};
type FeedbackDb={prepare(sql:string):FeedbackStatement};
type FeedbackRow={
 id:number;kind:"bug"|"idea"|"other";message:string;contact:string;page:string;created_at:string;
 status:"new"|"working"|"done";reviewed_at:string|null;user_id:string|null
};
const feedbackStatuses=new Set(["new","working","done"]);
const feedbackKinds=new Set(["all","bug","idea","other"]);
const feedbackFilters=new Set(["all","new","working","done"]);
async function ensureFeedbackTables(db:FeedbackDb){
 // Matches the public POST bootstrap: the inbox can be opened before anyone submits.
 await db.prepare("CREATE TABLE IF NOT EXISTS crew_feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, message TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', page TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','working','done')), reviewed_at TEXT, user_id TEXT)").run();
}
async function listFeedback(request:Request,env:Context["env"]):Promise<Response>{
 const db=env.CREW_FEEDBACK_DB;
 if(!db||typeof db.prepare!=="function")return respond({error:"Feedback D1 binding unavailable"},503);
 const params=new URL(request.url).searchParams;
 const kind=params.get("kind")||"all",status=params.get("status")||"all",beforeRaw=params.get("before");
 if(!feedbackKinds.has(kind)||!feedbackFilters.has(status)||
    (beforeRaw!==null&&(!/^[1-9][0-9]{0,14}$/.test(beforeRaw)||!Number.isSafeInteger(Number(beforeRaw)))))
    return respond({error:"Invalid filter"},400);
 const before=beforeRaw?Number(beforeRaw):Number.MAX_SAFE_INTEGER;
 try{
  await ensureFeedbackTables(db);
  const summary=await db.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN status='new' THEN 1 ELSE 0 END) AS newCount, SUM(CASE WHEN status='working' THEN 1 ELSE 0 END) AS workingCount, SUM(CASE WHEN status='done' THEN 1 ELSE 0 END) AS doneCount FROM crew_feedback").first<{total:number;newCount:number;workingCount:number;doneCount:number}>();
  const result=await db.prepare("SELECT id,kind,message,contact,page,created_at,status,reviewed_at,user_id FROM crew_feedback WHERE (?='all' OR kind=?) AND (?='all' OR status=?) AND id < ? ORDER BY id DESC LIMIT 31")
   .bind(kind,kind,status,status,before).all<FeedbackRow>();
  if(!result.success||!Array.isArray(result.results))throw Error("DB query failed");
  const items=result.results.slice(0,30);
  return respond({items,hasMore:result.results.length>30,summary:{
   total:Number(summary?.total||0),new:Number(summary?.newCount||0),
   working:Number(summary?.workingCount||0),done:Number(summary?.doneCount||0)
  }});
 }catch{return respond({error:"Feedback data unavailable"},502)}
}
async function updateFeedback(request:Request,env:Context["env"]):Promise<Response>{
 const db=env.CREW_FEEDBACK_DB;
 if(!db||typeof db.prepare!=="function")return respond({error:"Feedback D1 binding unavailable"},503);
 const origin=new URL(request.url).origin;
 if(request.headers.get("origin")!==origin||request.headers.get("sec-fetch-site")==="cross-site")
  return respond({error:"Origin rejected"},403);
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type")||""))
  return respond({error:"JSON required"},415);
 if(Number(request.headers.get("content-length")||"0")>512)return respond({error:"Too large"},413);
 let body:unknown;
 try{
  const raw=await request.text();
  if(raw.length>512)return respond({error:"Too large"},413);
  body=JSON.parse(raw);
 }catch{return respond({error:"Invalid JSON"},400)}
 if(!body||typeof body!=="object"||Array.isArray(body))return respond({error:"Invalid update"},400);
 const input=body as Record<string,unknown>;
 if(typeof input.id!=="number"||!Number.isSafeInteger(input.id)||input.id<=0||!feedbackStatuses.has(String(input.status)))
  return respond({error:"Invalid update"},400);
 try{
  await ensureFeedbackTables(db);
  const updated=await db.prepare("UPDATE crew_feedback SET status=?,reviewed_at=CURRENT_TIMESTAMP WHERE id=?")
   .bind(String(input.status),Number(input.id)).run();
  if(!updated.success)return respond({error:"Feedback update failed"},502);
  if(updated.meta?.changes===0)return respond({error:"Feedback not found"},404);
  if(updated.meta?.changes!==1)return respond({error:"Feedback update failed"},502);
  return respond({ok:true,id:Number(input.id),status:String(input.status)});
 }catch{return respond({error:"Feedback update failed"},502)}
}

async function freeQuotaReport(env:Context["env"]){
 const db=env.CREW_AUTH_DB;
 if(!db)return respond({error:"Auth D1 unavailable"},503);
 try{
  const policy=await db.prepare("SELECT enabled,voice_cap,updated_at FROM crew_free_quota_policy WHERE id=1").first<{enabled:number;voice_cap:number;updated_at:number}>();
  if(!policy)return respond({error:"Quota migration required"},503);
  const day=taipeiReportDay();
  const [voice,usage]=await Promise.all([
   db.prepare("SELECT used FROM crew_guest_voice_daily WHERE day=?").bind(day).first<{used:number}>(),
   db.prepare("SELECT COALESCE(SUM(CASE WHEN visitor_hash LIKE 'metered:guest:%' THEN free_used_seconds ELSE 0 END),0) AS guest_seconds, COALESCE(SUM(CASE WHEN visitor_hash LIKE 'metered:member:%' THEN free_used_seconds ELSE 0 END),0) AS member_seconds FROM crew_guest_voice_usage WHERE day=?").bind(day).first<{guest_seconds:number;member_seconds:number}>()
  ]);
  return respond({day,enabled:policy.enabled===1,voiceCap:policy.voice_cap,updatedAt:policy.updated_at,
   voiceUsed:Number(voice?.used??0),guestVoiceSeconds:Number(usage?.guest_seconds??0),memberVoiceSeconds:Number(usage?.member_seconds??0)});
 }catch{return respond({error:"Quota migration or DB unavailable"},503)}
}
async function updateFreeQuota(request:Request,env:Context["env"]){
 const origin=new URL(request.url).origin;
 if(request.headers.get("origin")!==origin||request.headers.get("sec-fetch-site")==="cross-site")return respond({error:"Origin rejected"},403);
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type")||""))return respond({error:"JSON required"},415);
 if(Number(request.headers.get("content-length")||"0")>512)return respond({error:"Too large"},413);
 const db=env.CREW_AUTH_DB;if(!db)return respond({error:"Auth D1 unavailable"},503);
 try{
  const raw=await request.text();if(raw.length>512)return respond({error:"Too large"},413);
  let input;try{input=JSON.parse(raw)}catch{return respond({error:"Invalid JSON"},400)}
  if(!input||typeof input.enabled!=="boolean"||!Number.isInteger(input.voiceCap)||input.voiceCap<1||input.voiceCap>1000)
   return respond({error:"Invalid quota limits"},400);
  const changed=await db.prepare("UPDATE crew_free_quota_policy SET enabled=?,voice_cap=?,updated_at=? WHERE id=1").bind(input.enabled?1:0,input.voiceCap,Date.now()).run();
  if(changed.meta?.changes!==1)return respond({error:"Quota migration required"},503);
  return freeQuotaReport(env);
 }catch{return respond({error:"Quota update failed"},503)}
}

// D1 is the accounting source, not Analytics Engine. Only aggregate rows leave this admin endpoint.
// Known SKUs are deliberately explicit: a new catalog product must be classified before reporting.
const commerceSkus={
 "bazi-book-v2":{mode:"bazi",audience:"public"},
 "bazi-book-admin-test-v1":{mode:"bazi",audience:"admin_test"},
 "tarot-life-number-book-v1":{mode:"tarot",audience:"public"},
 "tarot-life-number-admin-test-v1":{mode:"tarot",audience:"admin_test"},
 "vedic-chart-book-v1":{mode:"vedic",audience:"public"},
 "vedic-chart-admin-test-v1":{mode:"vedic",audience:"admin_test"},
 "voice-50min-v1":{mode:"voice",audience:"public"},
 "voice-30min-v1":{mode:"voice",audience:"public"},
 "voice-70min-v1":{mode:"voice",audience:"public"},
 "voice-120min-v1":{mode:"voice",audience:"public"},
 "voice-30min-v2":{mode:"voice",audience:"public"},
 "voice-70min-v2":{mode:"voice",audience:"public"},
 "voice-120min-v2":{mode:"voice",audience:"public"},
 "voice-5min-admin-test-v1":{mode:"voice",audience:"admin_test"}
} as const;
const commerceInteger=(value:unknown)=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=0;

const memberIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const purchaseEvents=new Set(["commerce_buy_click","commerce_login_click","fortune_paid_purchase_click","voice_paid_purchase_click"]);
type CommerceMember={id:string;name:string};
async function purchaseMembers(db:FeedbackDb|undefined,ids:string[]){
 const members=new Map<string,CommerceMember>();
 if(!db)return members;
 const unique=[...new Set(ids.filter(id=>memberIdPattern.test(id)))];
 for(let i=0;i<unique.length;i+=50){
  const part=unique.slice(i,i+50);
  try{
   const result=await db.prepare("SELECT id,display_name AS name FROM crew_auth_users WHERE id IN ("+part.map(()=>"?").join(",")+")").bind(...part).all<CommerceMember>();
   if(result.success!==false&&Array.isArray(result.results))for(const row of result.results)if(part.includes(row.id))members.set(row.id,{id:row.id,name:String(row.name||"")});
  }catch{/* identity unavailable is not proof of anonymity */}
 }
 return members;
}
// User-facing order numbers encode an actual D1 order UUID, using the same format as productOrderNo.
function billingOrderNo(id:string){
 if(!memberIdPattern.test(id))return "";
 let n=BigInt("0x"+id.replaceAll("-","")),out="";
 const alphabet="0123456789ABCDEFGHIJKLMNOPQRSTUV";
 for(let i=0;i<26;i++){out=alphabet[Number(n&31n)]+out;n>>=5n}
 return "KP"+out;
}
export async function commercePurchaseIntents(env:Context["env"],bound:string){
 try{
  const result=await sql(env,"SELECT timestamp AS at, blob1 AS event, blob3 AS mode, blob8 AS audience, blob9 AS memberId, SUM(_sample_interval) AS count FROM crew_usage WHERE "+bound+" AND (blob1 IN ('commerce_buy_click','commerce_login_click') OR (blob1 IN ('fortune_paid_purchase_click','voice_paid_purchase_click') AND blob8 IN ('public','admin_test'))) GROUP BY at, event, mode, audience, memberId ORDER BY at DESC LIMIT 100");
  const members=await purchaseMembers(env.CREW_AUTH_DB,result.map(row=>String(row.memberId||"")));
  return result.flatMap(row=>{
   const event=String(row.event||""),raw=String(row.mode||""),browser=event.startsWith("commerce_"),mode=browser?raw.replace(/_admin$/,""):raw;
   if(!purchaseEvents.has(event)||!["bazi","tarot","vedic","voice"].includes(mode)||(!browser&&!["public","admin_test"].includes(String(row.audience))))return [];
   const member=event==="commerce_login_click"?null:members.get(String(row.memberId||""))??null;
   return [{at:String(row.at||""),event,mode,audience:browser?(raw.endsWith("_admin")?"admin_test":"public"):row.audience,count:Number(row.count||0),member}];
  });
 }catch{return null}
}
export async function commerceRecentOrders(env:Context["env"],days:number,now=Math.floor(Date.now()/1000)){
 const db=env.CREW_AUTH_DB;
 if(!db||![1,7,30].includes(days))return null;
 try{
  const skus=Object.keys(commerceSkus);
  const result=await db.prepare("SELECT o.id,o.user_id AS memberId,u.display_name AS name,o.product_id AS sku,o.amount_twd AS amountTwd,o.status,o.created_at AS createdAt FROM koolo_billing_orders o JOIN crew_auth_users u ON u.id=o.user_id WHERE o.provider='newebpay' AND o.created_at>=? AND o.created_at<=? AND o.product_id IN ("+skus.map(()=>"?").join(",")+") ORDER BY o.created_at DESC,o.id DESC LIMIT 100").bind(now-days*86400,now,...skus).all<{id:string;memberId:string;name:string;sku:string;amountTwd:number;status:string;createdAt:number}>();
  if(result.success===false||!Array.isArray(result.results))return null;
  return result.results.flatMap(row=>{
   if(!Object.hasOwn(commerceSkus,row.sku)||!["pending","paid","canceled","refunded","chargeback"].includes(row.status)||!commerceInteger(row.amountTwd)||!commerceInteger(row.createdAt))return [];
   const orderNo=billingOrderNo(row.id);
   if(!orderNo)return [];
   return [{...commerceSkus[row.sku as keyof typeof commerceSkus],orderNo,member:{id:row.memberId,name:String(row.name||"")},amountTwd:row.amountTwd,status:row.status,at:new Date(row.createdAt*1000).toISOString()}];
  });
 }catch{return null}
}

export async function commerceBillingStats(env:Context["env"],days:number,now=Math.floor(Date.now()/1000)){
 const db=env.CREW_AUTH_DB;
 if(!db||![1,7,30].includes(days)||!Number.isSafeInteger(now))return {products:null,voiceWallet:null};
 const start=now-days*86400;
 const products=async()=>{
  try{
   const skus=Object.keys(commerceSkus);
   const result=await db.prepare("WITH paid AS (SELECT user_id,product_id,COUNT(*) AS lifetimeOrders,SUM(CASE WHEN paid_at>=? THEN 1 ELSE 0 END) AS periodOrders,SUM(CASE WHEN paid_at>=? THEN amount_twd ELSE 0 END) AS periodAmount FROM koolo_billing_orders WHERE provider='newebpay' AND status='paid' AND provider_payment_id_hash IS NOT NULL AND paid_at<=? AND product_id IN ("+skus.map(()=>"?").join(",")+") GROUP BY user_id,product_id) SELECT product_id AS sku,COUNT(*) AS buyers,SUM(CASE WHEN lifetimeOrders>=2 THEN 1 ELSE 0 END) AS repeatBuyers,SUM(periodOrders) AS paidOrders,SUM(periodAmount) AS amountTwd FROM paid WHERE periodOrders>0 GROUP BY product_id").bind(start,start,now,...skus).all<{sku:string;buyers:number;repeatBuyers:number;paidOrders:number;amountTwd:number}>();
   if(!Array.isArray(result.results)||result.success===false)return null;
   const rows=result.results;
   if(rows.some(row=>!Object.hasOwn(commerceSkus,row.sku)||![row.buyers,row.repeatBuyers,row.paidOrders,row.amountTwd].every(commerceInteger)||row.repeatBuyers>row.buyers))return null;
   return skus.map(sku=>{
    const row=rows.find(item=>item.sku===sku);
    return {...commerceSkus[sku as keyof typeof commerceSkus],buyers:row?.buyers??0,repeatBuyers:row?.repeatBuyers??0,paidOrders:row?.paidOrders??0,amountTwd:row?.amountTwd??0};
   });
  }catch{return null}
 };
 const voiceWallet=async()=>{
  try{
   const row=await db.prepare("WITH wallets AS (SELECT user_id,MIN(CASE WHEN event_type='consume' THEN created_at END) AS firstConsume,COALESCE(SUM(CASE WHEN event_type='topup' THEN delta_available_seconds ELSE 0 END),0) AS totalGranted,COALESCE(SUM(CASE WHEN event_type='consume' THEN -delta_reserved_seconds ELSE 0 END),0) AS totalConsumed,COALESCE(SUM(CASE WHEN event_type='topup' AND created_at>=? THEN delta_available_seconds ELSE 0 END),0) AS granted,COALESCE(SUM(CASE WHEN event_type='consume' AND created_at>=? THEN -delta_reserved_seconds ELSE 0 END),0) AS consumed,SUM(CASE WHEN event_type='adjustment' THEN 1 ELSE 0 END) AS adjustments FROM koolo_voice_credit_ledger WHERE created_at<=? GROUP BY user_id) SELECT COALESCE(SUM(granted),0) AS grantedSeconds,COALESCE(SUM(consumed),0) AS consumedSeconds,COALESCE(SUM(CASE WHEN consumed>0 THEN 1 ELSE 0 END),0) AS usingAccounts,COALESCE(SUM(CASE WHEN firstConsume>=? THEN 1 ELSE 0 END),0) AS firstUsingAccounts,COALESCE(SUM(totalGranted),0) AS lifetimeGrantedSeconds,COALESCE(SUM(totalConsumed),0) AS lifetimeConsumedSeconds,COALESCE(SUM(adjustments),0) AS adjustments FROM wallets").bind(start,start,now,start).first<{grantedSeconds:number;consumedSeconds:number;usingAccounts:number;firstUsingAccounts:number;lifetimeGrantedSeconds:number;lifetimeConsumedSeconds:number;adjustments:number}>();
   if(!row||![row.grantedSeconds,row.consumedSeconds,row.usingAccounts,row.firstUsingAccounts,row.lifetimeGrantedSeconds,row.lifetimeConsumedSeconds,row.adjustments].every(commerceInteger))return null;
   return {grantedSeconds:row.grantedSeconds,consumedSeconds:row.consumedSeconds,usingAccounts:row.usingAccounts,firstUsingAccounts:row.firstUsingAccounts,lifetimeGrantedSeconds:row.lifetimeGrantedSeconds,lifetimeConsumedSeconds:row.lifetimeConsumedSeconds,hasAdjustments:row.adjustments>0};
  }catch{return null}
 };
 const [productRows,wallet]=await Promise.all([products(),voiceWallet()]);
 return {products:productRows,voiceWallet:wallet};
}

async function liveTokenReport(request:Request,env:Context["env"]){
 if(!/^[0-9a-f]{32}$/i.test(env.CREW_USAGE_ACCOUNT_ID||"")||!env.CREW_USAGE_SQL_TOKEN)return respond({error:"Analytics query credentials not configured"},503);
 const period=new URL(request.url).searchParams.get("days");
 const days=period==="1"?1:period==="30"?30:7;
 const bound="timestamp >= NOW() - INTERVAL '"+days+"' DAY";
  try{
   const rows=await sql(env,"SELECT blob3 AS source, blob4 AS channel, SUM(_sample_interval) AS count, SUM(_sample_interval * double2) AS known, SUM(_sample_interval * double15) AS inputKnown, SUM(_sample_interval * double16) AS outputKnown, SUM(_sample_interval * double3) AS inputTokens, SUM(_sample_interval * double4) AS outputTokens, SUM(_sample_interval * double5) AS thoughtTokens, SUM(_sample_interval * double7) AS cachedTokens, SUM(_sample_interval * double8) AS toolTokens FROM crew_usage WHERE "+bound+" AND blob1 = 'live_provider_turn_v1' GROUP BY source, channel LIMIT 6");
   return respond({days,rows});
  }catch{return respond({error:"Live token statistics unavailable"},502)}
}
export async function onRequestGet({request,env}:Context){
 if(!await verifyAccess(request,env))return respond({error:"Access denied or not configured"},403);
 const view=new URL(request.url).searchParams.get("view");
 if(view==="feedback")return listFeedback(request,env);
 if(view==="free-quota")return freeQuotaReport(env);
 if(view==="live-tokens")return liveTokenReport(request,env);
 if(view==="accounts"){
  const db=env.CREW_AUTH_DB;
  if(!db||typeof db.prepare!=="function")return respond({error:"Auth D1 binding unavailable"},503);
  try{
   const now=Math.floor(Date.now()/1000);
   const day=86400;
   const stats=await db.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN created_at>=? THEN 1 ELSE 0 END) AS new7, SUM(CASE WHEN created_at>=? THEN 1 ELSE 0 END) AS new30 FROM crew_auth_users").bind(now-7*day,now-30*day).first<{total:number;new7:number;new30:number}>();
   const sessions=await db.prepare("SELECT COUNT(DISTINCT user_id) AS activeSessions FROM crew_auth_sessions WHERE expires_at>?").bind(now).first<{activeSessions:number}>();
   return respond({total:Number(stats?.total||0),new7:Number(stats?.new7||0),new30:Number(stats?.new30||0),activeSessions:Number(sessions?.activeSessions||0),generatedAt:new Date().toISOString()});
  }catch{return respond({error:"Account statistics unavailable"},502)}
 }

 if(view!==null)return respond({error:"Invalid report view"},400);
 if(!/^[0-9a-f]{32}$/i.test(env.CREW_USAGE_ACCOUNT_ID||"")||!env.CREW_USAGE_SQL_TOKEN){
  return respond({error:"Analytics query credentials not configured"},503);
 }
 const period=new URL(request.url).searchParams.get("days");
 const days=period==="1"?1:period==="30"?30:7;
 // The period is fixed to 1/7/30, and no user-provided SQL or identifiers are accepted.
 const bound="timestamp >= NOW() - INTERVAL '"+days+"' DAY";
 const activeEvents="'ai_voice_exchange','teacher_conversation','friend_conversation','game_completed','vocabulary_practice','textbook_study','story_reading','story_narration','story_created','fortune_calculated','fortune_ai_interpreted','mate_briefing_ready','mate_handoff_completed','souls_created','souls_conversation','research_article_completed','text_chat_exchange','pronunciation_exchange','ai_talk_exchange','ai_talk_learner_joined','self_study_completed','self_study_marked','seo_quiz_completed','guest_trial_voice_exchange','shorts_conversation'";
 // Hard cutover: only the canonical microphone exchange event qualifies.
 const chatEvents="'ai_voice_exchange'";
 // Period-wide distinct browsers per stage; no joins, raw IDs or new DB.
 const journeyClickEvents="'home_entry_click','explore_entry_click','shorts_chat_click','guest_trial_start_click'";
 const journeyStartEvents="'teacher_conversation_start','friend_conversation_start','game_started','textbook_study','mate_handoff_started','souls_live_connected','story_narration'";
 const platformBound=" AND blob5 IN ('web','pwa','android_shell')";
 const previous="timestamp >= NOW() - INTERVAL '"+(days*2)+"' DAY AND timestamp < NOW() - INTERVAL '"+days+"' DAY";
 try{
  // Browser identity is deduplicated ACROSS the entire reporting period by SQL.
  // Never sum the per-day distinct counts to infer unique browsers.
  const [daily,active,eventUsers,chat,previousActive,previousChat,journeyClicks,journeyStarts,platformOpens,platformActive,platformChat,platformReturn,platformGames,retentionRows,wal,frequency,legacyFrequency,paidCommerce,commerceTotals,billingStats,purchaseIntents,commerceOrders]=await Promise.all([
   sql(env,"SELECT formatDateTime(timestamp, '%Y-%m-%d', 'Asia/Taipei') AS day, blob1 AS event, blob3 AS detail, SUM(_sample_interval) AS count, COUNT(DISTINCT blob2) AS users FROM crew_usage WHERE "+bound+" AND blob1 != 'live_provider_turn_v1' GROUP BY day, event, detail ORDER BY day ASC, event ASC LIMIT 5000"),
   sql(env,"SELECT COUNT(DISTINCT blob2) AS users FROM crew_usage WHERE "+bound+" AND blob1 IN ("+activeEvents+")"),
   sql(env,"SELECT blob1 AS event, COUNT(DISTINCT blob2) AS users FROM crew_usage WHERE "+bound+" AND blob1 != 'live_provider_turn_v1' GROUP BY event LIMIT 1000"),
   sql(env,"SELECT COUNT(DISTINCT blob2) AS users FROM crew_usage WHERE "+bound+" AND blob1 IN ("+chatEvents+")"),
   sql(env,"SELECT COUNT(DISTINCT blob2) AS users FROM crew_usage WHERE "+previous+" AND blob1 IN ("+activeEvents+")"),
   sql(env,"SELECT COUNT(DISTINCT blob2) AS users FROM crew_usage WHERE "+previous+" AND blob1 IN ("+chatEvents+")"),
   sql(env,"SELECT COUNT(DISTINCT blob2) AS users FROM crew_usage WHERE "+bound+" AND blob1 IN ("+journeyClickEvents+")"),
   sql(env,"SELECT COUNT(DISTINCT blob2) AS users FROM crew_usage WHERE "+bound+" AND blob1 IN ("+journeyStartEvents+")"),
   // Period-wide anonymous browsers grouped by fixed launch-surface enum (not Firebase).
   sql(env,"SELECT blob5 AS platform, COUNT(DISTINCT blob2) AS users FROM crew_usage WHERE "+bound+platformBound+" AND blob1 = 'app_opened' GROUP BY platform LIMIT 10"),
   sql(env,"SELECT blob5 AS platform, COUNT(DISTINCT blob2) AS users FROM crew_usage WHERE "+bound+platformBound+" AND blob1 IN ("+activeEvents+") GROUP BY platform LIMIT 10"),
   sql(env,"SELECT blob5 AS platform, COUNT(DISTINCT blob2) AS users FROM crew_usage WHERE "+bound+platformBound+" AND blob1 IN ("+chatEvents+") GROUP BY platform LIMIT 10"),
   sql(env,"SELECT blob5 AS platform, COUNT(DISTINCT blob2) AS users FROM crew_usage WHERE "+bound+platformBound+" AND blob1 = 'user_returned' GROUP BY platform LIMIT 10"),
   sql(env,"SELECT blob5 AS platform, COUNT(DISTINCT blob2) AS users FROM crew_usage WHERE "+bound+platformBound+" AND blob1 = 'game_completed' GROUP BY platform LIMIT 10"),
   sql(env,"SELECT formatDateTime(timestamp, '%Y-%m-%d', 'Asia/Taipei') AS day, blob1 AS event, COUNT(DISTINCT blob2) AS users FROM crew_usage WHERE timestamp >= NOW() - INTERVAL '"+(days+9)+"' DAY AND blob1 IN ('retention_cohort_started','retention_d1_returned','retention_d7_returned') GROUP BY day, event ORDER BY day ASC LIMIT 300"),
   weeklyActiveLearners(env),
   voiceFrequency(env,bound,chatEvents),
   legacyVoiceFrequency(env,bound),
   // The admin-only detail view exposes the order number and test/public flag, never user or birth data.
   sql(env,"SELECT timestamp AS at, blob1 AS event, blob3 AS mode, blob7 AS orderNo, blob8 AS audience, double2 AS amountTwd, SUM(_sample_interval) AS count FROM crew_usage WHERE "+bound+" AND blob8 IN ('public','admin_test') AND blob1 IN ('fortune_paid_entry_view','fortune_paid_purchase_click','fortune_paid_order_created','fortune_paid_checkout_redirect','fortune_paid_payment_success','fortune_paid_payment_failed','fortune_paid_payment_canceled','fortune_paid_generation_started','fortune_paid_generation_completed','fortune_paid_generation_failed','fortune_paid_reader_opened','fortune_paid_pdf_downloaded','voice_paid_purchase_click','voice_paid_order_created','voice_paid_checkout_ready','voice_paid_payment_success','voice_paid_credit_granted') GROUP BY at, event, mode, orderNo, audience, amountTwd ORDER BY at DESC LIMIT 500").catch(()=>null),
   sql(env,"SELECT blob1 AS event, blob3 AS mode, blob8 AS audience, SUM(_sample_interval) AS count, COUNT(DISTINCT blob2) AS browsers FROM crew_usage WHERE "+bound+" AND (blob1 IN ('commerce_offer_view','commerce_buy_click','commerce_login_click','commerce_free_exhausted') OR (blob8 IN ('public','admin_test') AND blob1 IN ('fortune_paid_entry_view','fortune_paid_purchase_click','fortune_paid_order_created','fortune_paid_checkout_redirect','fortune_paid_payment_success','fortune_paid_payment_failed','fortune_paid_payment_canceled','fortune_paid_generation_started','fortune_paid_generation_completed','fortune_paid_generation_failed','fortune_paid_reader_opened','fortune_paid_pdf_downloaded','voice_paid_purchase_click','voice_paid_order_created','voice_paid_checkout_ready','voice_paid_payment_success','voice_paid_credit_granted'))) GROUP BY event, mode, audience LIMIT 250").catch(()=>null),
   commerceBillingStats(env,days),
   commercePurchaseIntents(env,bound),
   commerceRecentOrders(env,days)
  ]);
  const rows=daily.map(row=>({day:String(row.day||""),event:String(row.event||""),detail:String(row.detail||""),
    count:Number(row.count||0),users:Number(row.users||0)}));
  return respond({
   days,activeUsers:Number(active[0]?.users||0),chatUsers:Number(chat[0]?.users||0),
   previousActiveUsers:Number(previousActive[0]?.users||0),
   previousChatUsers:Number(previousChat[0]?.users||0),
   retention:retentionSummary(retentionRows,days),
   wal,
   legacyVoiceFrequency:legacyFrequency,
   voiceFrequency:frequency&&frequency.reduce((sum,count)=>sum+count,0)===Number(chat[0]?.users||0)?frequency:null,
   eventUsers:eventUsers.map(row=>({event:String(row.event||""),users:Number(row.users||0)})),
   journey:{
    opened:Number(eventUsers.find(row=>row.event==="app_opened")?.users||0),
    clicked:Number(journeyClicks[0]?.users||0),
    started:Number(journeyStarts[0]?.users||0),
    engaged:Number(active[0]?.users||0),
    returned:Number(eventUsers.find(row=>row.event==="user_returned")?.users||0)
   },
   billingStats,purchaseIntents,commerceOrders,
   commerceTotals:commerceTotals&&commerceTotals.length<250?commerceTotals.flatMap(row=>{
    const event=String(row.event||""),rawMode=String(row.mode||"");
    const browser=["commerce_offer_view","commerce_buy_click","commerce_login_click","commerce_free_exhausted"].includes(event);
    const mode=browser?rawMode.replace(/_admin$/,""):rawMode;
    if(!["bazi","tarot","vedic","voice"].includes(mode)||(!browser&&!["fortune_paid_entry_view","fortune_paid_purchase_click","fortune_paid_order_created","fortune_paid_checkout_redirect","fortune_paid_payment_success","fortune_paid_payment_failed","fortune_paid_payment_canceled","fortune_paid_generation_started","fortune_paid_generation_completed","fortune_paid_generation_failed","fortune_paid_reader_opened","fortune_paid_pdf_downloaded","voice_paid_purchase_click","voice_paid_order_created","voice_paid_checkout_ready","voice_paid_payment_success","voice_paid_credit_granted"].includes(event)))return [];
    if(!browser&&row.audience!=="admin_test"&&row.audience!=="public")return [];
    const audience=browser?(rawMode.endsWith("_admin")?"admin_test":"public"):row.audience;
    return [{event,mode,audience,count:Number(row.count||0),browsers:browser?Number(row.browsers||0):null}];
   }):null,
   paidEvents:paidCommerce?.map(row=>({
    at:String(row.at||""),event:String(row.event||""),
    mode:["bazi","tarot","vedic","voice"].includes(String(row.mode))?String(row.mode):"",
    orderNo:!purchaseEvents.has(String(row.event))&&row.event!=="fortune_paid_entry_view"&&/^KP[0-7][0-9A-V]{25}$/.test(String(row.orderNo||""))?String(row.orderNo):"",
    audience:row.audience==="admin_test"?"admin_test":"public",
    amountTwd:Number.isSafeInteger(Number(row.amountTwd))?Number(row.amountTwd):0,
    count:Number(row.count||0)
   }))??null,
   platformBreakdown:["web","pwa","android_shell"].map(platform=>{
    const get=(results:Row[])=>Number(results.find(row=>row.platform===platform)?.users||0);
    return {platform,opened:get(platformOpens),active:get(platformActive),chat:get(platformChat),
      returned:get(platformReturn),gamesCompleted:get(platformGames)};
   }),
   rows,generatedAt:new Date().toISOString()
  });
 }catch{
  return respond({error:"Analytics data is unavailable. Check the binding, dataset and read token."},502);
 }
}
export async function onRequestPost({request,env}:Context){
 if(!await verifyAccess(request,env))return respond({error:"Access denied or not configured"},403);
 const view=new URL(request.url).searchParams.get("view");
 if(view==="free-quota")return updateFreeQuota(request,env);
 if(view!=="feedback")return respond({error:"Invalid report view"},400);
 return updateFeedback(request,env);
}
export async function onRequest(){
 return new Response(null,{status:405,headers:{Allow:"GET, POST","Cache-Control":"no-store"}});
}
