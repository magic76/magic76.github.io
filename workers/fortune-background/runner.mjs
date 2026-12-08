import {advancePaidBook,PAID_BOOK_SKUS} from "../../server/koolo-paid-book.mjs";
import {advanceLabReport} from "../../server/koolo-fortune-report-lab.mjs";
import {fortuneBackgroundStart,LAB_BOOK28_PROGRESS_VERSIONS,PAID_BACKGROUND_VERSIONS,retryableLabFailure,FORTUNE_RECLAIM_SEC} from "../../server/koolo-fortune-background-config.mjs";
export const DAILY_BOOK_LIMIT=50;
export const taipeiDay=ms=>Math.floor((ms+28800000)/86400000);
export const slotId=(day,slot)=>"fortune-book-"+day+"-"+slot;
const marks=items=>items.map(()=>"?").join(",");
const UUID=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const scope="EXISTS (SELECT 1 FROM koolo_billing_orders o WHERE o.id=koolo_fortune_reports.order_id AND o.user_id=koolo_fortune_reports.user_id AND o.status='paid' AND o.provider='newebpay' AND o.product_kind='fortune_report' AND o.product_id IN ("+marks(PAID_BOOK_SKUS)+"))";
// A run owns a book until it finishes, fails, or stops checkpointing for ten minutes.
// The per-batch lease remains the final protection against duplicate provider calls.
const eligible="(COALESCE(json_extract(content_json,'$.backgroundRun'),'')='' OR updated_at<=?) AND COALESCE(json_extract(content_json,'$.lease.until'),0)<=?";
export async function pendingBooks(db,start,now,limit=3,runId=""){
 const sql="SELECT kind,id,user_id"+(runId?",content_json":"")+" FROM ("+
  "SELECT 'paid' AS kind,r.id,r.user_id,r.content_json,r.updated_at,o.paid_at AS queued_at FROM koolo_fortune_reports r JOIN koolo_billing_orders o ON o.id=r.order_id AND o.user_id=r.user_id WHERE r.status='generating' AND o.status='paid' AND o.provider='newebpay' AND o.product_kind='fortune_report' AND o.product_id IN ("+marks(PAID_BOOK_SKUS)+") AND r.version IN ("+marks(PAID_BACKGROUND_VERSIONS)+") AND MAX(r.updated_at,o.paid_at)>=? UNION ALL "+
  "SELECT 'lab' AS kind,id,user_id,content_json,updated_at,created_at AS queued_at FROM koolo_fortune_lab_reports WHERE status='generating' AND updated_at>=? AND CASE WHEN json_valid(content_json) THEN json_extract(content_json,'$.version') END IN ("+marks(LAB_BOOK28_PROGRESS_VERSIONS)+")) "+
  "WHERE CASE WHEN json_valid(content_json) THEN ("+eligible+(runId?" OR json_extract(content_json,'$.backgroundRun')=?":"")+") ELSE 0 END ORDER BY "+(runId?"CASE WHEN json_extract(content_json,'$.backgroundRun')=? THEN 0 ELSE 1 END,":"")+"queued_at,id LIMIT ?";
 const rows=await db.prepare(sql).bind(...PAID_BOOK_SKUS,...PAID_BACKGROUND_VERSIONS,start,start,...LAB_BOOK28_PROGRESS_VERSIONS,Math.floor(now/1000)-FORTUNE_RECLAIM_SEC,now,...(runId?[runId,runId]:[]),limit).all();
 return rows.results||[];
}
export async function claimBook(db,start,now,runId){
 // Concurrent slots may see the same first row. Compare-and-swap and retry selection.
 for(let attempt=0;attempt<6;attempt++){
  const row=(await pendingBooks(db,start,now,1,runId))[0];
  if(!row)return null;
  if(!UUID.test(row.id)||typeof row.user_id!=="string"||!row.user_id)throw Error("INVALID_QUEUED_BOOK");
  const job={kind:row.kind,id:row.id,userId:row.user_id};
  const content=JSON.parse(row.content_json);
  // Recover the same claim after a crash between D1 write and Workflow step persistence.
  if(content.backgroundRun===runId)return job;
  const paid=row.kind==="paid",table=paid?"koolo_fortune_reports":"koolo_fortune_lab_reports";
  const updated=await db.prepare("UPDATE "+table+" SET content_json=?,updated_at=? WHERE id=? AND user_id=? AND status='generating' AND content_json=? AND "+eligible+(paid?" AND "+scope:""))
   .bind(JSON.stringify({...content,backgroundRun:runId}),Math.floor(now/1000),row.id,row.user_id,row.content_json,Math.floor(now/1000)-FORTUNE_RECLAIM_SEC,now,...(paid?PAID_BOOK_SKUS:[])).run();
  if(Number(updated.meta?.changes)===1)return job;
 }
 return null;
}
export async function advanceBackgroundBook(env,job,runId){
 if(!fortuneBackgroundStart(env)||!env.KOOLO_PAID_GEMINI_KEY)return {status:"unavailable"};
 const db=env.CREW_AUTH_DB;
 if(job.kind==="paid"){
  const r=await advancePaidBook({db,userId:job.userId,reportId:job.id,env,background:true,backgroundRunId:runId});
  return {status:r.status,retryable:r.retryable===true};
 }
 if(job.kind!=="lab")return {status:"not_found"};
 const res=await advanceLabReport({db,userId:job.userId},{env},job.id,false,runId);
 const x=await res.json();
 if(!x.report)return {status:res.status===404?"not_found":"unavailable"};
 return {status:x.report.progress?.busy?"busy":x.report.status,retryable:retryableLabFailure(x.report.progress?.lastFailure)};
}
// Each instance claims exactly one book; no persistent lane or daily seen list.
export async function runFortuneBook({env,day,slot,instanceId,step,clock=Date.now,claim=claimBook,advance=advanceBackgroundBook}){
 const start=fortuneBackgroundStart(env);
 if(!start||!Number.isInteger(day)||!Number.isInteger(slot)||slot<0||slot>=DAILY_BOOK_LIMIT||instanceId!==slotId(day,slot)||!env.KOOLO_PAID_GEMINI_KEY)return {status:"disabled"};
 const selected=await step.do("claim-book",{retries:{limit:2,delay:"10 seconds",backoff:"exponential"}},async()=>{
  if(taipeiDay(clock())!==day)return null;
  return claim(env.CREW_AUTH_DB,start,clock(),instanceId);
 });
 if(!selected)return {status:"empty"};
 let retry=0,busy=0,status="generating";
 for(let batch=0;batch<30;batch++){
  const result=await step.do("batch-"+batch,{retries:{limit:0,delay:"1 second"},timeout:"2 minutes"},async()=>{
   try{return await advance(env,selected,instanceId)}catch{return {status:"unavailable"}}
  });
  status=result.status;
  if(["ready","not_found","unavailable","key_unavailable"].includes(status))break;
  if(status==="busy"){
   if(++busy>3)break;
   await step.sleep("lease-"+batch,"95 seconds");continue;
  }
  if(status==="failed"){
   if(!result.retryable||retry>=2)break;
   await step.sleep("retry-"+batch,retry++===0?"30 seconds":"90 seconds");continue;
  }
  if(status!=="generating")break;
 }
 return {status};
}
export async function dispatchBooks(env,now=Date.now(),pending=pendingBooks){
 const start=fortuneBackgroundStart(env);
 if(!start||!env.KOOLO_PAID_GEMINI_KEY)return 0;
 const day=taipeiDay(now);
 const jobs=await pending(env.CREW_AUTH_DB,start,now,3);
 if(!jobs.length)return 0;
 // Slot IDs are a durable hard cap even across crashes, concurrent cron ticks,
 // retries, or a new Worker version. createBatch skips IDs already in use.
 // The allocated prefix is normally contiguous. A transient get failure can
 // waste an admission opportunity but cannot create more than 50 daily IDs.
 let low=0,high=DAILY_BOOK_LIMIT;
 while(low<high){
  const mid=Math.floor((low+high)/2);
  try{await env.FORTUNE_WORKFLOW.get(slotId(day,mid));low=mid+1}catch{high=mid}
 }
 const batch=Array.from({length:Math.min(jobs.length,DAILY_BOOK_LIMIT-low)},(_,i)=>({id:slotId(day,low+i),params:{day,slot:low+i}}));
 if(!batch.length)return 0;
 const created=await env.FORTUNE_WORKFLOW.createBatch(batch);
 return created.length;
}
