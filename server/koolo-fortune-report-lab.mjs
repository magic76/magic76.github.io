import {fortuneBackgroundStart,LAB_BOOK28_PROGRESS_VERSIONS} from "./koolo-fortune-background-config.mjs";
import {reportLabHtml} from "./koolo-fortune-lab-html.mjs";
import {normalizeLabFacts,validateLabChapters,generateLabChapters,generateLabPart,PARTS,BOOK28_PARTS,BOOK28_VERSION,BOOK28_MODEL,BOOK28_BATCH_SIZE,BOOK28_TIMEOUT_MS,BOOK28_LEASE_MS,normalizeBook28Facts,validateBook28Chapters,book28PagePrompt,normalizePaidModeBookFacts,paidModeParts,validatePaidModeChapters,labPartPrompt} from "./koolo-fortune-lab-core.mjs";
/** Private acceptance lab. No real checkout or grants. Admin permission is delegated to the existing /usage verifyAccess guard on every request. */
const ORIGINS=new Set(["https://koolo.app","https://www.3sssi.com"]);
const SESSION="__Host-crew_session";
const UUID=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const HEADERS={"Content-Type":"application/json; charset=utf-8","Cache-Control":"private, no-store",
 "X-Koolo-Fortune-Lab-API":"v1",
 "Vary":"Cookie","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff",
 "X-Robots-Tag":"noindex, nofollow, noarchive","X-Frame-Options":"DENY"};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:HEADERS});
const hash=async s=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))].map(n=>n.toString(16).padStart(2,"0")).join("");
const nowSec=()=>Math.floor(Date.now()/1000);
const taipeiStart=n=>Math.floor((n+28800)/86400)*86400-28800;
// The owner explicitly authorized paid-key use only for the administrator book28 lab.
const labKey=(env,book28)=>book28?env?.KOOLO_PAID_GEMINI_KEY:env?.KOOLO_FORTUNE_LAB_GEMINI_KEY;
const validLabKey=key=>typeof key==="string"&&key.trim().length>=15;
const modelName=env=>/^gemini-[a-zA-Z0-9.-]{2,55}$/.test(env?.KOOLO_FORTUNE_LAB_MODEL||"gemini-3.5-flash")?
 env?.KOOLO_FORTUNE_LAB_MODEL||"gemini-3.5-flash":null;
async function owner({request,env,verifyAdmin},method){
 let origin;try{origin=new URL(request.url).origin}catch{return {error:reply({error:"NOT_FOUND"},404)}}
 if(!ORIGINS.has(origin))return {error:reply({error:"NOT_FOUND"},404)};
 if(request.method!==method)return {error:reply({error:"METHOD_NOT_ALLOWED"},405)};
 if(!env?.CREW_AUTH_DB)return {error:reply({error:"UNAVAILABLE"},503)};
 const token=(request.headers.get("Cookie")||"").split(";").map(x=>x.trim())
  .find(x=>x.startsWith(SESSION+"="))?.slice(SESSION.length+1)||"";
 if(!/^[A-Za-z0-9_-]{43}$/.test(token))return {error:reply({error:"LOGIN_REQUIRED"},401)};
 try{
  const r=await env.CREW_AUTH_DB.prepare("SELECT user_id FROM crew_auth_sessions WHERE token_hash=? AND expires_at>?")
   .bind(await hash(token),nowSec()).first();
  if(!r||typeof r.user_id!=="string")return {error:reply({error:"LOGIN_REQUIRED"},401)};
  // Requires a real Koolo account for per-user report ownership AND the
  // *same* server-side authorization that protects /usage and its report API.
  // Never trust the SPA admin card, a client-supplied flag, or a second allowlist.
  if(typeof verifyAdmin!=="function")return {error:reply({error:"NOT_FOUND"},404)};
  let admin=false;
  try{admin=await verifyAdmin(request,env)===true}catch{/* fail closed */}
  if(!admin)return {error:reply({error:"NOT_FOUND"},404)};
  return {db:env.CREW_AUTH_DB,userId:r.user_id};
 }catch{return {error:reply({error:"UNAVAILABLE"},503)}}
}
const PROGRESS_VERSION="bazi-private-lab-progress-v1";
const BOOK28_PROGRESS="bazi-private-lab-book28-progress-v1";
const extendedVersions={bazi:BOOK28_VERSION,tarot:"tarot-private-lab-book28-v1",vedic:"vedic-private-lab-book28-v1"};
const progressVersion=mode=>mode==="bazi"?BOOK28_PROGRESS:extendedVersions[mode]+"-progress";
const modeOf=(version,progress=false)=>Object.keys(extendedVersions).find(mode=>version===(progress?progressVersion(mode):extendedVersions[mode]));
const reportParts=p=>{const mode=modeOf(p.version,true);return !mode?PARTS:mode==="bazi"?BOOK28_PARTS:paidModeParts(mode)};
const validExtended=(mode,chapters,facts)=>mode==="bazi"?validateBook28Chapters(chapters,facts):validatePaidModeChapters(mode,chapters,facts);
function parseProgress(row){
 let obj;try{obj=JSON.parse(row.content_json||"null")}catch{return null}
 const mode=modeOf(obj?.version,true);
 if(!obj||(!mode&&obj.version!==PROGRESS_VERSION)||!obj.chapters||typeof obj.chapters!=="object"||Array.isArray(obj.chapters))return null;
 if(mode&&mode!=="bazi"){
  if(obj.facts?.mode!==mode||!normalizePaidModeBookFacts(obj.facts,mode))return null;
 }else if(typeof obj.facts?.fourPillars!=="string"||typeof obj.facts?.dayMaster!=="string")return null;
 return obj;
}
function progressSummary(row){
 const saved=parseProgress(row);if(!saved)return null;
 const parts=reportParts(saved);
 const summary={completed:parts.filter(k=>typeof saved.chapters[k]==="string").length,
  total:parts.length,busy:!!(saved.lease&&Number(saved.lease.until)>Date.now())};
 // Only the authenticated owner can retrieve this controlled, non-PII code.
 if(row.status==="failed"&&typeof saved.lastFailure==="string"&&
  /^[A-Z][A-Z0-9_]{2,55}$/.test(saved.lastFailure))summary.lastFailure=saved.lastFailure;
 return summary;
}
function storedMode(row){
 try{const v=JSON.parse(row.content_json||"null")?.version;return modeOf(v,true)||modeOf(v)||"bazi"}catch{return "bazi"}
}
const rowSummary=r=>({id:String(r.id),status:String(r.status),createdAt:Number(r.created_at),mode:storedMode(r),
 model:String(r.model||""),usage:{promptTokens:Number(r.prompt_tokens||0),outputTokens:Number(r.output_tokens||0)},
 ...(progressSummary(r)?{progress:progressSummary(r)}:{})});
function readyReport(row){
 if(row.status!=="ready")return null;
 let content;
 try{content=JSON.parse(row.content_json||"")}catch{return null}
 const mode=modeOf(content?.version);
 if(!content||!content.facts||!(mode?validExtended(mode,content.chapters,content.facts):validateLabChapters(content.chapters,content.facts)))return null;
 return {...rowSummary(row),version:content.version||"bazi-private-lab-v1",facts:content.facts,chapters:content.chapters,...(mode?{metrics:content.metrics}: {})};
}
function existingReportResponse(row){
 if(row.status==="ready"){
  const report=readyReport(row);
  return report?reply({report},200):reply({error:"REPORT_INVALID"},503);
 }
 if(row.status==="generating")return reply({report:rowSummary(row)},202);
 return null;
}
// Export only existing, owner-scoped NT$99 lab snapshots; no writes or AI calls.
// Chart facts may still be personal: use fictional cases for external evaluation.
const csvCell=value=>{
 let text=String(value??"");
 if(/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(text))text="'"+text;
 return '"'+text.replaceAll('"','""')+'"';
};
async function exportBook28(a,mode="bazi"){
 try{
  const result=await a.db.prepare("SELECT id,status,created_at,model,prompt_tokens,output_tokens,content_json FROM koolo_fortune_lab_reports "+
   "WHERE user_id=? AND status='ready' AND CASE WHEN json_valid(content_json) THEN json_extract(content_json,'$.version') END=? "+
   "ORDER BY created_at DESC,id DESC LIMIT 100").bind(a.userId,extendedVersions[mode]).all();
  if(!Array.isArray(result.results))return reply({error:"UNAVAILABLE"},503);
  const rows=[["case_id","run_id","generated_at_utc","report_version","model","chapter_id","chart_facts_json","generated_text","current_prompt","report_prompt_tokens","report_output_tokens","report_metrics_json"]];
  for(const row of result.results){
   const report=readyReport(row);
   if(!report||report.version!==extendedVersions[mode])return reply({error:"REPORT_INVALID"},503);
   const f=report.facts;
   const facts=mode!=="bazi"?normalizePaidModeBookFacts(f,mode):{fourPillars:f.fourPillars,dayMaster:f.dayMaster,element:f.element,strength:f.strength,
    weighted:f.weighted,counts:f.counts,luck:f.luck,relations:f.relations,
    annual:f.annual.map(({year,ganZhi,themes,stemTenGod,luckPillar})=>({year,ganZhi,themes,stemTenGod,luckPillar})),
    luckPillars:f.luckPillars.map(({ganZhi,startYear,endYear})=>({ganZhi,startYear,endYear}))};
   if(!facts)return reply({error:"REPORT_INVALID"},503);
   const factsJson=JSON.stringify(facts),caseId=await hash(factsJson),runId=await hash(report.id);
   for(const part of mode==="bazi"?BOOK28_PARTS:paidModeParts(mode))rows.push([caseId,runId,new Date(report.createdAt*1000).toISOString(),
    report.version,report.model,part,factsJson,report.chapters[part],mode==="bazi"?book28PagePrompt(facts,part):labPartPrompt(facts,part),
    report.usage.promptTokens,report.usage.outputTokens,JSON.stringify(report.metrics??{})]);
  }
  const csv="\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n")+"\r\n";
  return new Response(csv,{headers:{...HEADERS,"Content-Type":"text/csv; charset=utf-8",
   "Content-Disposition":'attachment; filename="koolo-fortune-book28-evaluation.csv"'}});
 }catch{return reply({error:"UNAVAILABLE"},503)}
}
export async function labGet(ctx){
 const a=await owner(ctx,"GET");if(a.error)return a.error;
 const url=new URL(ctx.request.url),id=url.searchParams.get("report");
 if(url.searchParams.get("export")==="book28"){
  const mode=url.searchParams.get("mode")||"bazi";
  if(!Object.hasOwn(extendedVersions,mode))return reply({error:"NOT_FOUND"},404);
  return exportBook28(a,mode);
 }
 if(id!==null){
  if(!UUID.test(id))return reply({error:"NOT_FOUND"},404);
  try{
   const row=await a.db.prepare("SELECT id,status,created_at,model,prompt_tokens,output_tokens,content_json FROM koolo_fortune_lab_reports WHERE id=? AND user_id=? LIMIT 1")
    .bind(id,a.userId).first();
   if(!row)return reply({error:"NOT_FOUND"},404);
   return existingReportResponse(row)||reply({report:rowSummary(row)});
  }catch{return reply({error:"UNAVAILABLE"},503)}
 }
 if(url.searchParams.has("list")){
  try{
   const rows=await a.db.prepare("SELECT id,status,created_at,model,prompt_tokens,output_tokens,content_json FROM koolo_fortune_lab_reports WHERE user_id=? ORDER BY created_at DESC LIMIT 20")
    .bind(a.userId).all();
   return reply({items:(rows.results||[]).map(rowSummary)});
  }catch{return reply({error:"MIGRATION_REQUIRED"},503)}
 }
 return reply({error:"NOT_FOUND"},404);
}
export async function labPage(ctx){
 const a=await owner(ctx,"GET");if(a.error)return a.error;
 const nonce=crypto.randomUUID().replaceAll("-","");
 return new Response(reportLabHtml(nonce),{status:200,headers:{
  "Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","Vary":"Cookie",
  "X-Robots-Tag":"noindex, nofollow, noarchive","X-Frame-Options":"DENY",
  // Native same-origin checkout form must send the real Origin, not null.
  "Referrer-Policy":"strict-origin","X-Content-Type-Options":"nosniff",
  "Content-Security-Policy":"default-src 'none'; script-src 'self'; style-src 'nonce-"+nonce+"' 'unsafe-inline'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
 }});
}
export async function labPost(ctx){
 const a=await owner(ctx,"POST");if(a.error)return a.error;
 if(ctx.request.headers.get("Origin")!==new URL(ctx.request.url).origin)return reply({error:"BAD_ORIGIN"},403);
 if(!(ctx.request.headers.get("Content-Type")||"").toLowerCase().startsWith("application/json"))return reply({error:"BAD_CONTENT_TYPE"},415);
 if(Number(ctx.request.headers.get("Content-Length")||0)>7000)return reply({error:"TOO_LARGE"},413);
 let payload;try{
  const raw=await ctx.request.text();
  if(raw.length>7000)return reply({error:"TOO_LARGE"},413);
  payload=JSON.parse(raw);
 }catch{return reply({error:"BAD_JSON"},400)}
 if(payload?.action==="advance"){
  if(!UUID.test(payload?.reportId||""))return reply({error:"NOT_FOUND"},404);
  return advanceLabReport(a,ctx,String(payload.reportId),Boolean(fortuneBackgroundStart(ctx.env)));
 }
 const book28=payload?.pipeline==="book28";
 const mode=payload?.mode===undefined?"bazi":payload.mode;
 if(!Object.hasOwn(extendedVersions,mode)||(!book28&&mode!=="bazi"))return reply({error:"INVALID_CHART"},400);
 const key=labKey(ctx.env,book28),model=book28?BOOK28_MODEL:modelName(ctx.env);
 if(!validLabKey(key)||!model)return reply({error:"AI_NOT_CONFIGURED"},503);
 const facts=book28?(mode==="bazi"?normalizeBook28Facts(payload?.facts):normalizePaidModeBookFacts(payload?.facts,mode)):normalizeLabFacts(payload?.facts);
 if(!facts||!UUID.test(payload?.requestId||""))return reply({error:"INVALID_CHART"},400);
 const incremental=book28||payload?.pipeline==="chapters";
 const version=book28?progressVersion(mode):PROGRESS_VERSION;
 const progressSeed=incremental?JSON.stringify({version,facts,chapters:{},
  usage:{promptTokens:0,outputTokens:0},lease:null}):null;
 let progressSource=progressSeed;
 const now=nowSec();
 let id=crypto.randomUUID();
 try{
  // A completed failed attempt should not permanently consume the daily 3-slot
  // acceptance quota. Mark abandoned synchronous attempts stale after 15 min.
  const background=fortuneBackgroundStart(ctx.env);
  // A queued background book may legitimately wait longer than 15 minutes.
  const preserve=background?" AND NOT (updated_at>=? AND CASE WHEN json_valid(content_json) THEN COALESCE(json_extract(content_json,'$.version'),'') ELSE '' END IN (?,?,?))":"";
  await a.db.prepare("UPDATE koolo_fortune_lab_reports SET status='failed',updated_at=? WHERE user_id=? AND status='generating' AND created_at<? AND updated_at<?"+preserve)
   .bind(now,a.userId,now-900,now-900,...(background?[background,...LAB_BOOK28_PROGRESS_VERSIONS]:[])).run();
  const insertion=await a.db.prepare(
   "INSERT INTO koolo_fortune_lab_reports(id,user_id,request_id,status,model,content_json,created_at,updated_at) "+
   "SELECT ?,?,?,'generating',?,?,?,? WHERE "+
   "(SELECT COUNT(1) FROM koolo_fortune_lab_reports WHERE user_id=? AND created_at>=? AND status IN ('generating','ready'))<3 "+
   "ON CONFLICT(user_id,request_id) DO NOTHING"
  ).bind(id,a.userId,payload.requestId,model,progressSeed,now,now,a.userId,taipeiStart(now)).run();
  if(Number(insertion.meta?.changes)!==1){
   const query="SELECT id,user_id,status,created_at,model,prompt_tokens,output_tokens,content_json FROM koolo_fortune_lab_reports WHERE user_id=? AND request_id=? LIMIT 1";
   const earlier=await a.db.prepare(query).bind(a.userId,payload.requestId).first();
   if(!earlier)return reply({error:"DAILY_LIMIT",limit:3},429);
   const existing=existingReportResponse(earlier);
   if(existing){
    if(book28&&background&&earlier.status==="generating")return advanceLabReport(a,ctx,String(earlier.id),true);
    return existing;
   }
   if(incremental){
    const earlierProgress=parseProgress(earlier);
    if(earlierProgress&&(earlierProgress.version!==version||JSON.stringify(earlierProgress.facts)!==JSON.stringify(facts)))
     return reply({error:"CHART_MISMATCH"},409);
    progressSource=earlier?.content_json||progressSeed;
    if(book28&&background&&earlierProgress)return advanceLabReport(a,ctx,String(earlier.id),true);
   }
   // A failed attempt may be explicitly retried with the SAME request ID.
   // Conditional update is atomic: concurrent requests cannot run two Gemini
   // generations. The active/ready count retains the existing daily limit.
   const claimed=await a.db.prepare(
    "UPDATE koolo_fortune_lab_reports SET status='generating',model=?,created_at=?,updated_at=?,content_json=CASE WHEN ?=1 THEN COALESCE(content_json,?) ELSE NULL END,prompt_tokens=0,output_tokens=0 "+
    "WHERE user_id=? AND request_id=? AND status='failed' AND "+
    "(SELECT COUNT(1) FROM koolo_fortune_lab_reports WHERE user_id=? AND created_at>=? AND status IN ('generating','ready'))<3"
   ).bind(model,now,now,incremental?1:0,progressSeed,a.userId,payload.requestId,a.userId,taipeiStart(now)).run();
   if(Number(claimed.meta?.changes)!==1){
    // Another caller may have claimed the failed row while this caller waited.
    const latest=await a.db.prepare(query).bind(a.userId,payload.requestId).first();
    const resolved=latest&&existingReportResponse(latest);
    if(resolved)return resolved;
    return reply({error:"DAILY_LIMIT",limit:3},429);
   }
   id=String(earlier.id);
  }
 }catch{return reply({error:"MIGRATION_REQUIRED"},503)}
 // New PWA protocol returns immediately; one chapter is generated by each
 // subsequent authenticated advance call. Legacy clients retain old behavior.
 if(incremental)return reply({report:rowSummary({id,status:"generating",created_at:now,
  model,content_json:progressSource,prompt_tokens:0,output_tokens:0}),...(book28&&fortuneBackgroundStart(ctx.env)?{background:true}:{})},202);
 const generationStart=Date.now();
 try{
  const generated=await generateLabChapters(facts,{key,model,fetcher:ctx.env?.FORTUNE_LAB_TEST_FETCH||fetch});
  const snapshot=JSON.stringify({version:"bazi-private-lab-v2",facts,chapters:generated.chapters});
  if(snapshot.length>50000)throw Error("REPORT_TOO_LARGE");
  // Persist the actual model used when a retired model returns 404, rather
  // than attributing a successful book to the failed initial model.
  const generatedModel=generated.model||model;
  await a.db.prepare("UPDATE koolo_fortune_lab_reports SET status='ready',model=?,content_json=?,prompt_tokens=?,output_tokens=?,updated_at=? WHERE id=? AND user_id=? AND status='generating'")
   .bind(generatedModel,snapshot,generated.usage.promptTokens,generated.usage.outputTokens,nowSec(),id,a.userId).run();
  return reply({report:{id,status:"ready",version:"bazi-private-lab-v2",createdAt:now,model:generatedModel,usage:generated.usage,facts,chapters:generated.chapters}},201);
 }catch(e){
  try{await a.db.prepare("UPDATE koolo_fortune_lab_reports SET status='failed',updated_at=? WHERE id=? AND user_id=? AND status='generating'")
   .bind(nowSec(),id,a.userId).run()}catch{/* no unauthorized write */}
  const reason=e instanceof Error?e.message:"";
  const upstream=/^UPSTREAM_(400|401|403|404|408|429|500|502|503|504)$/.exec(reason);
  const code=reason==="UPSTREAM_TIMEOUT"?"AI_TIMEOUT":
   reason==="QUALITY_CHECK_FAILED"?"QUALITY_CHECK_FAILED":
   reason==="UPSTREAM_INVALID_RESPONSE"?"GEMINI_INVALID_RESPONSE":
   upstream?"GEMINI_UPSTREAM_"+upstream[1]:"GENERATION_FAILED";
  // Do not log the birth chart, prompts, user id, response text, or API Key.
  console.warn("[fortune-lab] generation failed",JSON.stringify({code,elapsedMs:Date.now()-generationStart}));
  return reply({error:code,id},code==="AI_TIMEOUT"?504:502);
 }
}


/** Resume a checkpointed report by owner-scoped ID, with a compare-and-swap lease. */
export async function advanceLabReport(a,ctx,id,queueOnly=false,backgroundRunId){
 const query="SELECT id,status,created_at,model,content_json,prompt_tokens,output_tokens,updated_at FROM koolo_fortune_lab_reports WHERE id=? AND user_id=? LIMIT 1";
 const load=()=>a.db.prepare(query).bind(id,a.userId).first();
 let row;try{row=await load()}catch{return reply({error:"UNAVAILABLE"},503)}
 if(!row)return reply({error:"NOT_FOUND"},404);
 const already=existingReportResponse(row);
 if(row.status==="ready")return already||reply({error:"REPORT_INVALID"},503);
 let progress=parseProgress(row);
 if(!progress)return reply({error:"RESUME_REQUIRES_CHART",id},409);
 if(backgroundRunId&&progress.backgroundRun!==backgroundRunId)return reply({error:"NOT_FOUND"},404);
 // Select by the persisted pipeline, never by the previous row model or client input.
 const mode=modeOf(progress.version,true),book28=Boolean(mode);
 const key=labKey(ctx.env,book28),model=book28?BOOK28_MODEL:modelName(ctx.env);
 if(!validLabKey(key)||!model)return reply({error:"AI_NOT_CONFIGURED"},503);
 if(row.status==="failed"){
  const now=nowSec();
  let claim;
  const requeue=queueOnly&&book28;
  try{claim=await a.db.prepare(
   "UPDATE koolo_fortune_lab_reports SET status='generating',created_at=?,updated_at=? "+
   (requeue?",content_json=json_remove(content_json,'$.backgroundRun') ":"")+
   "WHERE id=? AND user_id=? AND status='failed' AND "+
   "(SELECT COUNT(1) FROM koolo_fortune_lab_reports WHERE user_id=? AND created_at>=? AND status IN ('generating','ready'))<3"+
   ((requeue||backgroundRunId)?" AND content_json=?":"")
  ).bind(now,now,id,a.userId,a.userId,taipeiStart(now),...((requeue||backgroundRunId)?[row.content_json]:[])).run()}
  catch{return reply({error:"UNAVAILABLE"},503)}
  if(Number(claim.meta?.changes)!==1){
   const latest=await load();
   return latest&&existingReportResponse(latest)||reply({error:"DAILY_LIMIT",limit:3},429);
  }
  row.status="generating";row.created_at=now;row.updated_at=now;
  if(requeue){row=await load();if(!row)return reply({error:"UNAVAILABLE"},503);progress=parseProgress(row);if(!progress)return reply({error:"REPORT_INVALID"},409);}
 }
 if(row.status!=="generating")return reply({error:"REPORT_INVALID"},409);
 if(queueOnly&&book28){
  const start=fortuneBackgroundStart(ctx.env);
  if(!start)return reply({error:"UNAVAILABLE"},503);
  if(Number(row.updated_at)<start){
   try{
    const updated=await a.db.prepare("UPDATE koolo_fortune_lab_reports SET updated_at=? WHERE id=? AND user_id=? AND status='generating' AND content_json=?")
     .bind(nowSec(),id,a.userId,row.content_json).run();
    if(Number(updated.meta?.changes)!==1)return reply({error:"UNAVAILABLE"},503);
   }catch{return reply({error:"UNAVAILABLE"},503)}
  }
  return reply({report:rowSummary(row),background:true},202);
 }
 if(progress.lease&&Number(progress.lease.until)>Date.now())
  return reply({report:rowSummary(row)},202);
 const parts=reportParts(progress);
 const batch=parts.filter(k=>typeof progress.chapters[k]!=="string").slice(0,book28?BOOK28_BATCH_SIZE:1);
 if(!batch.length)return reply({error:"REPORT_INVALID"},409);
 const token=crypto.randomUUID();
 const reserved=JSON.stringify({...progress,lastFailure:null,lease:{token,until:Date.now()+(book28?BOOK28_LEASE_MS:45000)}});
 const previous=row.content_json;
 let lease;
 try{
  lease=await a.db.prepare(
   "UPDATE koolo_fortune_lab_reports SET content_json=?,updated_at=? "+
   "WHERE id=? AND user_id=? AND status='generating' AND content_json=?"
  ).bind(reserved,nowSec(),id,a.userId,previous).run();
 }catch{return reply({error:"UNAVAILABLE"},503)}
 if(Number(lease.meta?.changes)!==1){
  const latest=await load();
  return latest&&existingReportResponse(latest)||reply({error:"UNAVAILABLE"},503);
 }
 const started=Date.now();
 let checkpoint=reserved,failedPart=batch[0],firstFailure=null;
 const activeLease=JSON.parse(reserved).lease;
 // One existing report lease owns the entire bounded batch. Provider calls
 // run concurrently; only this invocation serializes checkpoint writes.
 // Each call sees the same already-completed chapters, never in-flight text.
 const pending=new Map(batch.map(part=>[part,(async()=>{
  const chapterStarted=Date.now();
  try{
   const result=await generateLabPart(progress.facts,part,
    {key,model,fetcher:ctx.env?.FORTUNE_LAB_TEST_FETCH||fetch,...(book28?{timeoutMs:BOOK28_TIMEOUT_MS,repairCompletedChapters:progress.chapters}:{})});
   return {part,result,elapsedMs:Date.now()-chapterStarted};
  }catch(error){return {part,error:error instanceof Error?error:Error("GENERATION_FAILED")}}
 })()]));
 try{
  while(pending.size){
   const item=await Promise.race(pending.values());
   const {part,result,elapsedMs}=item;
   pending.delete(part);
   if(item.error){
    if(!firstFailure){firstFailure=item.error;failedPart=part}
    continue;
   }
   const chapters={...progress.chapters,[part]:result.text};
   const done=parts.every(k=>typeof chapters[k]==="string");
   // Also compare against peers saved earlier in this batch. Never persist
   // duplicate prose, even when the parallel requests started together.
   if((book28&&Object.values(progress.chapters).some(t=>t.trim()===result.text.trim()))||
    (done&&!(book28?validExtended(mode,chapters,progress.facts):validateLabChapters(chapters,progress.facts)))){
    if(!firstFailure){firstFailure=Error("QUALITY_CHECK_FAILED");failedPart=part}
    continue;
   }
   const usage={promptTokens:Number(progress.usage?.promptTokens||0)+result.usage.promptTokens,
    outputTokens:Number(progress.usage?.outputTokens||0)+result.usage.outputTokens};
   const actualModel=result.model||model,prior=progress.metrics?.models||{},previousModel=prior[actualModel]||{};
   // Sum successful per-page generation time, not wall-clock batch time.
   const metrics={successfulElapsedMs:(progress.metrics?.successfulElapsedMs||0)+elapsedMs,models:{...prior,[actualModel]:{
    promptTokens:(previousModel.promptTokens||0)+result.usage.promptTokens,
    outputTokens:(previousModel.outputTokens||0)+result.usage.outputTokens}}};
   const next={...progress,chapters,usage,...(book28?{metrics}:{}),lastFailure:null,lease:pending.size||firstFailure?activeLease:null};
   const snapshot=JSON.stringify(done?
    {version:book28?extendedVersions[mode]:"bazi-private-lab-v2",facts:progress.facts,chapters,...(book28?{metrics}:{})}:next);
   if(snapshot.length>50000){
    if(!firstFailure){firstFailure=Error("REPORT_TOO_LARGE");failedPart=part}
    continue;
   }
   const write=await a.db.prepare(
    "UPDATE koolo_fortune_lab_reports SET status=?,model=?,content_json=?,prompt_tokens=?,output_tokens=?,updated_at=? "+
    "WHERE id=? AND user_id=? AND status='generating' AND content_json=?"
   ).bind(done?"ready":"generating",actualModel,snapshot,usage.promptTokens,usage.outputTokens,
    nowSec(),id,a.userId,checkpoint).run();
   if(Number(write.meta?.changes)!==1){
    // Ownership changed. Do not overwrite another invocation's progress or
    // release its lease. Drain our bounded calls before returning.
    await Promise.all(pending.values());
    const latest=await load();
    return latest&&existingReportResponse(latest)||reply({error:"UNAVAILABLE"},503);
   }
   checkpoint=snapshot;progress=next;
   row={...row,status:done?"ready":"generating",model:actualModel,content_json:snapshot,
    prompt_tokens:usage.promptTokens,output_tokens:usage.outputTokens};
   console.info("[fortune-lab] chapter saved",JSON.stringify({part,elapsedMs,
    model:actualModel,finishReason:result.finishReason,chapterChars:result.text.length,
    promptTokens:result.usage.promptTokens,outputTokens:result.usage.outputTokens,
    completed:parts.filter(k=>typeof chapters[k]==="string").length}));
  }
  if(firstFailure)throw firstFailure;
  return row.status==="ready"?reply({report:readyReport(row)},201):reply({report:rowSummary(row)},202);
 }catch(e){
  // Other calls must settle before releasing this batch lease.
  await Promise.all(pending.values());
  // Classify without recording the prompt, birth chart, raw upstream response,
  // user identifier or API key. A failed chapter stays resumable by this owner.
  const reason=e instanceof Error?e.message:"";
  const upstream=/^UPSTREAM_(400|401|403|404|408|429|500|502|503|504)$/.exec(reason);
  const code=reason==="UPSTREAM_TIMEOUT"?"AI_TIMEOUT":
   reason==="QUALITY_CHECK_FAILED"?"QUALITY_CHECK_FAILED":
   reason==="UPSTREAM_INVALID_RESPONSE"?"GEMINI_INVALID_RESPONSE":
   reason==="UPSTREAM_EMPTY"?"GEMINI_EMPTY":
   reason==="UPSTREAM_TRUNCATED"?"GEMINI_TRUNCATED":
   reason==="UPSTREAM_BLOCKED"?"GEMINI_BLOCKED":
   reason==="UPSTREAM_UNFINISHED"?"GEMINI_INCOMPLETE":
   reason==="UPSTREAM_INVALID_FORMAT"?"GEMINI_INVALID_FORMAT":
   reason==="INVALID_JSON"?"GEMINI_INVALID_JSON":
   reason==="REPORT_TOO_LARGE"?"REPORT_TOO_LARGE":
   upstream?"GEMINI_UPSTREAM_"+upstream[1]:"GENERATION_FAILED";
  const failedContent=JSON.stringify({...progress,lease:null,lastFailure:code});
  let persisted=false;
  try{
   const result=await a.db.prepare(
    "UPDATE koolo_fortune_lab_reports SET status='failed',content_json=?,updated_at=? "+
    "WHERE id=? AND user_id=? AND status='generating' AND content_json=?"
   ).bind(failedContent,nowSec(),id,a.userId,checkpoint).run();
   persisted=Number(result.meta?.changes)===1;
  }catch{/* Preserve the original classified error. */}
  console.warn("[fortune-lab] chapter failed",JSON.stringify({part:failedPart,code,elapsedMs:Date.now()-started,persisted}));
  if(!persisted)return reply({error:"UNAVAILABLE",id},503);
  // This is an expected application-level *generation outcome*, not a broken
  // HTTP gateway. Return 200 with a typed failed report to avoid Cloudflare
  // custom 5xx error-page replacement hiding the actionable failure code.
  return reply({report:rowSummary({...row,status:"failed",content_json:failedContent})});
 }
}
