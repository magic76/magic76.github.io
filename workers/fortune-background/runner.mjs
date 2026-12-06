import {advancePaidBook,PAID_BOOK_SKUS} from "../../server/koolo-paid-book.mjs";
import {advanceLabReport} from "../../server/koolo-fortune-report-lab.mjs";
import {fortuneBackgroundStart,LAB_BOOK28_PROGRESS_VERSIONS,PAID_BACKGROUND_VERSIONS,retryableLabFailure} from "../../server/koolo-fortune-background-config.mjs";
export const LANE_LIMITS=[17,17,16];
export const taipeiDay=ms=>Math.floor((ms+28800000)/86400000);
const marks=items=>items.map(()=>"?").join(",");
const UUID=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
// D1 rows are the queue. Each UUID belongs to one lane.
export async function nextBook(db,start,lane,seen){
 const excluded=seen.length?" AND (kind||':'||id) NOT IN ("+marks(seen)+")":"";
 const sql="SELECT kind,id,user_id FROM ("+
  "SELECT 'paid' AS kind,r.id,r.user_id,o.paid_at AS queued_at FROM koolo_fortune_reports r JOIN koolo_billing_orders o ON o.id=r.order_id AND o.user_id=r.user_id WHERE r.status='generating' AND o.status='paid' AND o.provider='newebpay' AND o.product_kind='fortune_report' AND o.product_id IN ("+marks(PAID_BOOK_SKUS)+") AND r.version IN ("+marks(PAID_BACKGROUND_VERSIONS)+") AND MAX(r.updated_at,o.paid_at)>=? UNION ALL "+
  "SELECT 'lab' AS kind,id,user_id,created_at AS queued_at FROM koolo_fortune_lab_reports WHERE status='generating' AND updated_at>=? AND CASE WHEN json_valid(content_json) THEN json_extract(content_json,'$.version') END IN ("+marks(LAB_BOOK28_PROGRESS_VERSIONS)+")) "+
  "WHERE (instr('0123456789abcdef',lower(substr(id,-1)))-1)%3=?"+excluded+" ORDER BY queued_at,id LIMIT 1";
 const row=await db.prepare(sql).bind(...PAID_BOOK_SKUS,...PAID_BACKGROUND_VERSIONS,start,start,...LAB_BOOK28_PROGRESS_VERSIONS,lane,...seen).first();
 if(!row)return null;
 if(!UUID.test(row.id)||typeof row.user_id!=="string"||!row.user_id)throw Error("INVALID_QUEUED_BOOK");
 return {kind:row.kind,id:row.id,userId:row.user_id};
}
export async function advanceBackgroundBook(env,job){
 if(!fortuneBackgroundStart(env)||!env.KOOLO_PAID_GEMINI_KEY)return {status:"unavailable"};
 const db=env.CREW_AUTH_DB;
 if(job.kind==="paid"){
  const r=await advancePaidBook({db,userId:job.userId,reportId:job.id,env,background:true});
  return {status:r.status,retryable:r.retryable===true};
 }
 if(job.kind!=="lab")return {status:"not_found"};
 const res=await advanceLabReport({db,userId:job.userId},{env},job.id);
 const x=await res.json();
 if(!x.report)return {status:res.status===404?"not_found":"unavailable"};
 return {status:x.report.progress?.busy?"busy":x.report.status,retryable:retryableLabFailure(x.report.progress?.lastFailure)};
}
// Durable daily lane IDs and steps retain admission counts across replay.
// Idle checks every five minutes bound Free-plan step consumption.
export async function runFortuneLane({env,day,lane,step,clock=Date.now,select=nextBook,advance=advanceBackgroundBook}){
 const start=fortuneBackgroundStart(env),limit=LANE_LIMITS[lane];
 if(!start||!limit||!Number.isInteger(day)||!env.KOOLO_PAID_GEMINI_KEY)return {admitted:0};
 const end=(day+1)*86400000-28800000,seen=[];
 let idle=0,scan=0;
 while(seen.length<limit&&idle<288){
  const selected=await step.do("select-"+scan++,{retries:{limit:2,delay:"10 seconds",backoff:"exponential"}},async()=>{
   if(clock()>=end)return {closed:true};
   return {job:await select(env.CREW_AUTH_DB,start,lane,seen)};
  });
  if(selected.closed)break;
  const job=selected.job;
  if(!job){await step.sleep("idle-"+idle++,"5 minutes");continue}
  seen.push(job.kind+":"+job.id);
  let retry=0,busy=0;
  for(let batch=0;batch<30;batch++){
   const result=await step.do("book-"+seen.length+"-batch-"+batch,{retries:{limit:0,delay:"1 second"},timeout:"2 minutes"},async()=>{
    try{return await advance(env,job)}catch{return {status:"unavailable"}}
   });
   if(["ready","not_found","unavailable","key_unavailable"].includes(result.status))break;
   if(result.status==="busy"){
    if(++busy>3)break;
    await step.sleep("lease-"+seen.length+"-"+batch,"95 seconds");continue;
   }
   if(result.status==="failed"){
    if(!result.retryable||retry>=2)break;
    await step.sleep("retry-"+seen.length+"-"+batch,retry++===0?"30 seconds":"90 seconds");continue;
   }
   if(result.status!=="generating")break;
  }
 }
 return {admitted:seen.length};
}
export async function ensureDailyLanes(env,now=Date.now()){
 if(!fortuneBackgroundStart(env)||!env.KOOLO_PAID_GEMINI_KEY)return;
 const day=taipeiDay(now);
 for(let lane=0;lane<LANE_LIMITS.length;lane++){
  const id="fortune-"+day+"-"+lane;
  try{await env.FORTUNE_WORKFLOW.create({id,params:{day,lane}})}
  catch(error){
   try{const instance=await env.FORTUNE_WORKFLOW.get(id);await instance.status()}catch{throw error}
  }
 }
}
