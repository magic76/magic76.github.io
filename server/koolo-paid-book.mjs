import {fortuneBackgroundStart,retryableGenerationError} from "./koolo-fortune-background-config.mjs";
// Paid book delivery. Existing BaZi delivery remains one checkpointed chapter per request.
// Tarot/Vedic use the same owner-scoped order, paid key, immutable report row and
// bookshelf, with three independently checkpointed Hydrogen chapters per request.
import {
 BOOK28_PARTS,book28PageTitle,validateBook28Chapters,generateLabPart,
 normalizePaidModeBookFacts,paidModeParts,paidModePageTitle,validatePaidModeChapters
} from "./koolo-fortune-lab-core.mjs";
import {writePaidEvent} from "./koolo-fortune-paid-analytics.mjs";

export const PAID_BOOK_VERSION="bazi-book28-v1";
export const TAROT_BOOK_VERSION="tarot-life-number-v1";
export const VEDIC_BOOK_VERSION="vedic-chart-v1";
export const PAID_BOOK_SKU="bazi-book-v2";
export const ACCEPTANCE_BOOK_SKU="bazi-book-admin-test-v1";
export const TAROT_PAID_BOOK_SKU="tarot-life-number-book-v1";
export const TAROT_ACCEPTANCE_BOOK_SKU="tarot-life-number-admin-test-v1";
export const VEDIC_PAID_BOOK_SKU="vedic-chart-book-v1";
export const VEDIC_ACCEPTANCE_BOOK_SKU="vedic-chart-admin-test-v1";
export const PUBLIC_BOOK_SKUS=[PAID_BOOK_SKU,TAROT_PAID_BOOK_SKU,VEDIC_PAID_BOOK_SKU];
export const ACCEPTANCE_BOOK_SKUS=[ACCEPTANCE_BOOK_SKU,TAROT_ACCEPTANCE_BOOK_SKU,VEDIC_ACCEPTANCE_BOOK_SKU];
export const PAID_BOOK_SKUS=[...PUBLIC_BOOK_SKUS,...ACCEPTANCE_BOOK_SKUS];
const SKU_MODE={
 [PAID_BOOK_SKU]:"bazi",[ACCEPTANCE_BOOK_SKU]:"bazi",
 [TAROT_PAID_BOOK_SKU]:"tarot",[TAROT_ACCEPTANCE_BOOK_SKU]:"tarot",
 [VEDIC_PAID_BOOK_SKU]:"vedic",[VEDIC_ACCEPTANCE_BOOK_SKU]:"vedic"
};
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const MAX_CONTENT=131072;
const BAZI_MODEL="gemini-3.5-flash";
const MULTI_MODEL="gemini-4-hydrogen";
const nowSec=()=>Math.floor(Date.now()/1000);
const snapshot=value=>{const json=JSON.stringify(value);if(json.length>MAX_CONTENT)throw Error("BOOK_TOO_LARGE");return json};
const placeholders=PAID_BOOK_SKUS.map(()=>"?").join(",");
const scope="EXISTS (SELECT 1 FROM koolo_billing_orders o WHERE o.id=koolo_fortune_reports.order_id AND o.user_id=koolo_fortune_reports.user_id AND o.status='paid' AND o.product_kind='fortune_report' AND o.product_id IN ("+placeholders+") AND o.provider='newebpay')";
const query="SELECT r.id,r.mode,r.status,r.version,r.content_json,r.updated_at,o.paid_at,o.product_id,o.amount_twd FROM koolo_fortune_reports r JOIN koolo_billing_orders o ON o.id=r.order_id AND o.user_id=r.user_id WHERE r.id=? AND r.user_id=? AND o.status='paid' AND o.product_kind='fortune_report' AND o.product_id IN ("+placeholders+") AND o.provider='newebpay'";

export const paidBookModeForSku=sku=>SKU_MODE[sku]||"";
export const isPaidBookSku=sku=>Boolean(SKU_MODE[sku]);
export const isAcceptanceBookSku=sku=>ACCEPTANCE_BOOK_SKUS.includes(sku);
export const isPublicBookSku=sku=>PUBLIC_BOOK_SKUS.includes(sku);
export const paidBookVersionForMode=mode=>mode==="bazi"?PAID_BOOK_VERSION:mode==="tarot"?TAROT_BOOK_VERSION:mode==="vedic"?VEDIC_BOOK_VERSION:"";
export const paidBookPartsForMode=mode=>mode==="bazi"?BOOK28_PARTS:paidModeParts(mode);
export const paidBookTitleForMode=mode=>mode==="bazi"?"專屬一生命書":mode==="tarot"?"塔羅生命靈數命書":mode==="vedic"?"印度星盤命書":"";
export const paidBookPartTitle=(mode,part)=>mode==="bazi"?book28PageTitle(part):paidModePageTitle(mode,part);

export function paidBookSeed(rawFacts,mode="bazi"){
 const facts=normalizePaidModeBookFacts(rawFacts,mode);
 if(!facts)return null;
 return snapshot({version:paidBookVersionForMode(mode),mode,facts,chapters:{},lease:null});
}
// The report row and pending order must be inserted in the same atomic D1 batch.
export function preparePaidBook({db,orderId,userId,rawFacts,productId,timestamp=nowSec(),strictAcceptance=false,mode}){
 const sku=productId||(strictAcceptance?ACCEPTANCE_BOOK_SKU:PAID_BOOK_SKU);
 const selectedMode=mode||paidBookModeForSku(sku);
 if(!db||typeof userId!=="string"||!userId||typeof orderId!=="string"||!UUID.test(orderId)||
    !Number.isSafeInteger(timestamp)||timestamp<=0||!isPaidBookSku(sku)||
    (strictAcceptance&&!isAcceptanceBookSku(sku))||(!strictAcceptance&&!isPublicBookSku(sku))||
    paidBookModeForSku(sku)!==selectedMode)return null;
 const seed=paidBookSeed(rawFacts,selectedMode);if(!seed)return null;
 const version=paidBookVersionForMode(selectedMode);
 const title=strictAcceptance&&selectedMode==="bazi"?"管理員驗收命書":
  strictAcceptance?"管理員驗收 · "+paidBookTitleForMode(selectedMode):paidBookTitleForMode(selectedMode);
 if(strictAcceptance){
  return db.prepare("INSERT INTO koolo_fortune_reports(id,order_id,user_id,mode,title,status,version,content_json,created_at,updated_at) VALUES (?,?,?,?,?,'generating',?,?,?,?)")
   .bind(orderId,orderId,userId,selectedMode,title,version,seed,timestamp,timestamp);
 }
 return db.prepare("INSERT INTO koolo_fortune_reports(id,order_id,user_id,mode,title,status,version,content_json,created_at,updated_at) SELECT id,id,user_id,?,?,'generating',?,?,?,? FROM koolo_billing_orders WHERE id=? AND user_id=? AND status='pending' AND product_kind='fortune_report' AND product_id=? AND provider='newebpay' ON CONFLICT(order_id) DO NOTHING")
  .bind(selectedMode,title,version,seed,timestamp,timestamp,orderId,userId,sku);
}
function storedFactsValid(f){
 if(f?.mode==="bazi"){
  // Do not re-normalize old BaZi snapshots against the current calendar year.
  // A buyer may resume a five-year report after the year has changed.
  return typeof f.fourPillars==="string"&&Array.isArray(f.annual)&&f.annual.length===5&&
   Array.isArray(f.luckPillars)&&f.luckPillars.length>0;
 }
 return Boolean(normalizePaidModeBookFacts(f,f?.mode));
}
function readProgress(raw){
 if(typeof raw!=="string"||raw.length>MAX_CONTENT)return null;
 let p;try{p=JSON.parse(raw)}catch{return null}
 // Reports created before mode was added are BaZi by their immutable version.
 const mode=p?.mode||(p?.version===PAID_BOOK_VERSION?"bazi":"");
 const parts=paidBookPartsForMode(mode),version=paidBookVersionForMode(mode);
 if(!parts.length||p?.version!==version||!p.facts||!storedFactsValid({...p.facts,mode})||
    !p.chapters||typeof p.chapters!=="object"||Array.isArray(p.chapters)||
    Object.entries(p.chapters).some(([k,v])=>!parts.includes(k)||typeof v!=="string"||v.trim().length<150||v.trim().length>280))return null;
 const facts={...p.facts,mode};
 return {...p,mode,facts};
}
export function paidBookSections(p){
 const parts=paidBookPartsForMode(p?.mode);
 if(!parts.length)return null;
 const valid=p.mode==="bazi"?validateBook28Chapters(p.chapters,p.facts):validatePaidModeChapters(p.mode,p.chapters,p.facts);
 if(!valid)return null;
 return parts.map(part=>({title:paidBookPartTitle(p.mode,part),body:p.chapters[part]}));
}
export function paidBookProgress(raw){
 const p=readProgress(raw);if(!p)return null;
 const parts=paidBookPartsForMode(p.mode);
 return {completed:parts.filter(k=>typeof p.chapters[k]==="string").length,total:parts.length,busy:Number(p.lease?.until)>Date.now()};
}
function outcome(status,p){return {status,...(p?{progress:paidBookProgress(snapshot(p))}:{})}}
const analyticsFor=row=>({mode:String(row.mode),amountTwd:Number(row.amount_twd)||0,orderId:String(row.id),adminTest:isAcceptanceBookSku(row.product_id)});

// Browser requests can queue a retry but cannot drive AI during background rollout.
export async function queuePaidBook({db,userId,reportId,env}){
 const start=fortuneBackgroundStart(env);
 if(!start||!db||typeof userId!=="string"||!userId||typeof reportId!=="string"||!UUID.test(reportId))return {status:"not_found"};
 try{
  const row=await db.prepare(query).bind(reportId,userId,...PAID_BOOK_SKUS).first();
  if(!row||row.status==="revoked")return {status:"not_found"};
  if(row.status==="ready")return {status:"ready"};
  if(!["generating","failed"].includes(row.status))return {status:"not_found"};
  const p=readProgress(row.content_json);
  if(!p||p.mode!==row.mode||p.version!==row.version||paidBookModeForSku(row.product_id)!==p.mode)return {status:"unavailable"};
  if(row.status==="failed"||Math.max(Number(row.updated_at)||0,Number(row.paid_at)||0)<start){
   const changed=await db.prepare("UPDATE koolo_fortune_reports SET status='generating',updated_at=?,content_json=json_remove(content_json,'$.backgroundRun') WHERE id=? AND user_id=? AND status IN ('generating','failed') AND content_json=? AND "+scope)
    .bind(nowSec(),reportId,userId,row.content_json,...PAID_BOOK_SKUS).run();
   if(changed.meta?.changes!==1)return {status:"busy",background:true};
  }
  return {...outcome("generating",p),background:true};
 }catch{return {status:"unavailable"}}
}
export async function advancePaidBook({db,userId,reportId,env,fetcher=fetch,background=false,backgroundRunId}){
 if(!db||typeof userId!=="string"||!userId||typeof reportId!=="string"||!UUID.test(reportId))return {status:"not_found"};
 const load=()=>db.prepare(query).bind(reportId,userId,...PAID_BOOK_SKUS).first();
 const save=(status,content,previous,version)=>db.prepare("UPDATE koolo_fortune_reports SET status=?,content_json=?,updated_at=? WHERE id=? AND user_id=? AND version=? AND status IN ('generating','failed') AND content_json=? AND "+scope)
  .bind(status,content,nowSec(),reportId,userId,version,previous,...PAID_BOOK_SKUS).run();
 try{
  const row=await load();if(!row||row.status==="revoked")return {status:"not_found"};
  if(row.status==="ready")return {status:"ready"};
  if(!["generating","failed"].includes(row.status))return {status:"not_found"};
  const p=readProgress(row.content_json);
  if(!p||p.mode!==row.mode||p.version!==row.version||paidBookModeForSku(row.product_id)!==p.mode)return {status:"unavailable"};
  if(backgroundRunId&&p.backgroundRun!==backgroundRunId)return {status:"not_found"};
  const key=env?.KOOLO_PAID_GEMINI_KEY;
  if(typeof key!=="string"||!key.trim())return {status:"key_unavailable"};
  if(Number(p.lease?.until)>Date.now())return outcome("busy",p);
  const parts=paidBookPartsForMode(p.mode);
  const missing=parts.filter(k=>typeof p.chapters[k]!=="string");
  const batch=p.mode==="bazi"?missing.slice(0,1):missing.slice(0,3);
  if(!batch.length)return {status:"unavailable"};
  // Preserve the existing BaZi lease and one-page delivery. Multi-mode uses
  // the approved three-way Hydrogen pipeline with a 60s budget per chapter.
  const leaseMs=p.mode==="bazi"?45000:90000;
  const reserved=snapshot({...p,lease:{token:crypto.randomUUID(),until:Date.now()+leaseMs}});
  if((await save("generating",reserved,row.content_json,row.version)).meta?.changes!==1)return {status:"busy"};
  const owned=await load();
  if(!owned||owned.content_json!==reserved||owned.status!=="generating")return {status:"not_found"};
  const analytics=analyticsFor(row);
  writePaidEvent(env,"fortune_paid_generation_started",analytics);

  if(p.mode==="bazi"){
   const part=batch[0];
   try{
    const result=await generateLabPart(p.facts,part,{key,model:BAZI_MODEL,fetcher,...(background?{repairCompletedChapters:p.chapters}:{})});
    const chapters={...p.chapters,[part]:result.text};
    if(Object.values(p.chapters).some(v=>v.trim()===result.text.trim()))throw Error("QUALITY_CHECK_FAILED");
    const next={...p,chapters,lease:null};
    const done=BOOK28_PARTS.every(k=>typeof chapters[k]==="string");
    const sections=done?paidBookSections(next):null;
    if(done&&!sections)throw Error("QUALITY_CHECK_FAILED");
    const final=snapshot(done?{sections}:next);
    if((await save(done?"ready":"generating",final,reserved,row.version)).meta?.changes!==1)return {status:"not_found"};
    if(done)writePaidEvent(env,"fortune_paid_generation_completed",analytics);
    return done?{status:"ready"}:outcome("generating",next);
   }catch(error){
    const failed={...p,lease:null};
    if((await save("failed",snapshot(failed),reserved,row.version)).meta?.changes!==1)return {status:"not_found"};
    writePaidEvent(env,"fortune_paid_generation_failed",analytics);
    return {...outcome("failed",failed),...(background?{retryable:retryableGenerationError(error)}:{})};
   }
  }

  let progress=JSON.parse(reserved),progressRaw=reserved,writeQueue=Promise.resolve(),checkpointError=null;
  const checkpoint=(part,text)=>{
   const task=writeQueue.then(async()=>{
    if(checkpointError)throw checkpointError;
    if(Object.values(progress.chapters).some(v=>v.trim()===text.trim()))throw Error("QUALITY_CHECK_FAILED");
    const next={...progress,chapters:{...progress.chapters,[part]:text}};
    const raw=snapshot(next);
    const result=await save("generating",raw,progressRaw,row.version);
    if(result.meta?.changes!==1)throw Error("CHECKPOINT_CONFLICT");
    progress=next;progressRaw=raw;
   });
   writeQueue=task.catch(error=>{checkpointError=error});
   return task;
  };
  const tasks=await Promise.allSettled(batch.map(async part=>{
   const result=await generateLabPart(p.facts,part,{key,model:MULTI_MODEL,timeoutMs:60000,fetcher,...(background?{repairCompletedChapters:p.chapters}:{})});
   await checkpoint(part,result.text);
  }));
  await writeQueue;
  const failed=tasks.some(result=>result.status==="rejected")||Boolean(checkpointError);
  if(failed){
   const released={...progress,lease:null};
   if((await save("failed",snapshot(released),progressRaw,row.version)).meta?.changes!==1)return {status:"not_found"};
   writePaidEvent(env,"fortune_paid_generation_failed",analytics);
   return {...outcome("failed",released),...(background?{retryable:(!checkpointError||retryableGenerationError(checkpointError))&&tasks.filter(task=>task.status==="rejected").every(task=>retryableGenerationError(task.reason))}:{})};
  }
  const done=parts.every(part=>typeof progress.chapters[part]==="string");
  const sections=done?paidBookSections(progress):null;
  if(done&&!sections){
   const released={...progress,lease:null};
   if((await save("failed",snapshot(released),progressRaw,row.version)).meta?.changes!==1)return {status:"not_found"};
   writePaidEvent(env,"fortune_paid_generation_failed",analytics);
   return outcome("failed",released);
  }
  const released={...progress,lease:null};
  // Preserve the already-normalized derived facts for chart rendering in completed mode books.
  const final=snapshot(done?{sections,facts:released.facts}:released);
  if((await save(done?"ready":"generating",final,progressRaw,row.version)).meta?.changes!==1)return {status:"not_found"};
  if(done){
   writePaidEvent(env,"fortune_paid_generation_completed",analytics);
   return {status:"ready"};
  }
  return outcome("generating",released);
 }catch{return {status:"unavailable"}}
}
