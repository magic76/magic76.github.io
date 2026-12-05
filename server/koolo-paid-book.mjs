// Paid book delivery using the existing report row and lab writing primitives.
// No payment route, catalog or automatic background job is enabled here.
import {BOOK28_PARTS,book28PageTitle,normalizeBook28Facts,validateBook28Chapters,generateLabPart} from "./koolo-fortune-lab-core.mjs";
export const PAID_BOOK_VERSION="bazi-book28-v1";
export const PAID_BOOK_SKU="bazi-book-v2";
export const ACCEPTANCE_BOOK_SKU="bazi-book-admin-test-v1";
const BOOK_SKUS=[PAID_BOOK_SKU,ACCEPTANCE_BOOK_SKU];
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const MAX_CONTENT=131072;
const MODEL="gemini-3.5-flash";
const nowSec=()=>Math.floor(Date.now()/1000);
const snapshot=value=>{const json=JSON.stringify(value);if(json.length>MAX_CONTENT)throw Error("BOOK_TOO_LARGE");return json};
const scope="EXISTS (SELECT 1 FROM koolo_billing_orders o WHERE o.id=koolo_fortune_reports.order_id AND o.user_id=koolo_fortune_reports.user_id AND o.status='paid' AND o.product_kind='fortune_report' AND o.product_id IN (?,?) AND o.provider='newebpay')";
const query="SELECT r.id,r.status,r.content_json FROM koolo_fortune_reports r JOIN koolo_billing_orders o ON o.id=r.order_id AND o.user_id=r.user_id WHERE r.id=? AND r.user_id=? AND r.version=? AND o.status='paid' AND o.product_kind='fortune_report' AND o.product_id IN (?,?) AND o.provider='newebpay'";

export function paidBookSeed(rawFacts){
 const facts=normalizeBook28Facts(rawFacts);
 if(!facts)return null;
 return snapshot({version:PAID_BOOK_VERSION,facts,chapters:{},lease:null});
}
// Trusted checkout orchestration must execute this statement in the SAME atomic
// batch as pending order creation and require both insertions before issuing MPG.
// Returning a prepared statement allows reuse without introducing a second order.
export function preparePaidBook({db,orderId,userId,rawFacts,timestamp=nowSec(),strictAcceptance=false}){
 if(!db||typeof userId!=="string"||!userId||typeof orderId!=="string"||!UUID.test(orderId)||!Number.isSafeInteger(timestamp)||timestamp<=0)return null;
 const seed=paidBookSeed(rawFacts);if(!seed)return null;
 // Strict insert in the same atomic batch as the new order; a missing parent,
 // duplicate report or failure rolls back all writes rather than issuing a form.
 if(strictAcceptance)return db.prepare("INSERT INTO koolo_fortune_reports(id,order_id,user_id,mode,title,status,version,content_json,created_at,updated_at) VALUES (?,?,?,'bazi','管理員驗收命書','generating',?,?,?,?)").bind(orderId,orderId,userId,PAID_BOOK_VERSION,seed,timestamp,timestamp);
 return db.prepare("INSERT INTO koolo_fortune_reports(id,order_id,user_id,mode,title,status,version,content_json,created_at,updated_at) SELECT id,id,user_id,'bazi','專屬一生命書','generating',?,?,?,? FROM koolo_billing_orders WHERE id=? AND user_id=? AND status='pending' AND product_kind='fortune_report' AND product_id=? AND provider='newebpay' ON CONFLICT(order_id) DO NOTHING")
 .bind(PAID_BOOK_VERSION,seed,timestamp,timestamp,orderId,userId,PAID_BOOK_SKU);
}
function readProgress(raw){
 if(typeof raw!=="string"||raw.length>MAX_CONTENT)return null;
 let p;try{p=JSON.parse(raw)}catch{return null}
 // The checkout already normalized facts against its calendar year; do not
 // re-normalize using today's year when a buyer resumes in a later year.
 if(p?.version!==PAID_BOOK_VERSION||typeof p.facts?.fourPillars!=="string"||!Array.isArray(p.facts.annual)||p.facts.annual.length!==5||
    !Array.isArray(p.facts.luckPillars)||!p.chapters||typeof p.chapters!=="object"||Array.isArray(p.chapters)||
    Object.entries(p.chapters).some(([k,v])=>!BOOK28_PARTS.includes(k)||typeof v!=="string"||v.length<150||v.length>280))return null;
 return p;
}
export function paidBookSections(p){
 if(!validateBook28Chapters(p?.chapters,p?.facts))return null;
 return BOOK28_PARTS.map(part=>({title:book28PageTitle(part),body:p.chapters[part]}));
}
export function paidBookProgress(raw){
 const p=readProgress(raw);
 return p?{completed:BOOK28_PARTS.filter(k=>typeof p.chapters[k]==="string").length,total:BOOK28_PARTS.length,busy:Number(p.lease?.until)>Date.now()}:null;
}
function outcome(status,p){return {status,...(p?{progress:paidBookProgress(snapshot(p))}:{})}}
export async function advancePaidBook({db,userId,reportId,env,fetcher=fetch}){
 if(!db||typeof userId!=="string"||!userId||typeof reportId!=="string"||!UUID.test(reportId))return {status:"not_found"};
 const load=()=>db.prepare(query).bind(reportId,userId,PAID_BOOK_VERSION,...BOOK_SKUS).first();
 const save=(status,content,previous)=>db.prepare("UPDATE koolo_fortune_reports SET status=?,content_json=?,updated_at=? WHERE id=? AND user_id=? AND version=? AND status IN ('generating','failed') AND content_json=? AND "+scope)
  .bind(status,content,nowSec(),reportId,userId,PAID_BOOK_VERSION,previous,...BOOK_SKUS).run();
 try{
  const row=await load();if(!row||row.status==="revoked")return {status:"not_found"};
  if(row.status==="ready")return {status:"ready"};
  if(!["generating","failed"].includes(row.status))return {status:"not_found"};
  const p=readProgress(row.content_json);if(!p)return {status:"unavailable"};
  const key=env?.KOOLO_PAID_GEMINI_KEY;
  if(typeof key!=="string"||!key.trim())return {status:"key_unavailable"};
  if(Number(p.lease?.until)>Date.now())return outcome("busy",p);
  const part=BOOK28_PARTS.find(k=>typeof p.chapters[k]!=="string");
  if(!part)return {status:"unavailable"};
  const reserved=snapshot({...p,lease:{token:crypto.randomUUID(),until:Date.now()+45000}});
  if((await save("generating",reserved,row.content_json)).meta?.changes!==1)return {status:"busy"};
  // Recheck paid ownership after acquiring the lease and before spending the key.
  const owned=await load();if(!owned||owned.content_json!==reserved||owned.status!=="generating")return {status:"not_found"};
  try{
   const result=await generateLabPart(p.facts,part,{key,model:MODEL,fetcher});
   const chapters={...p.chapters,[part]:result.text};
   if(Object.entries(p.chapters).some(([,v])=>v.trim()===result.text.trim()))throw Error("QUALITY_CHECK_FAILED");
   const next={...p,chapters,lease:null};
   const done=BOOK28_PARTS.every(k=>typeof chapters[k]==="string");
   const sections=done?paidBookSections(next):null;
   if(done&&!sections)throw Error("QUALITY_CHECK_FAILED");
   // Ready content contains only the final ordered prose. The existing ready
   // immutability trigger and paid-order join protect delivery.
   const final=snapshot(done?{sections}:next);
   if((await save(done?"ready":"generating",final,reserved)).meta?.changes!==1)return {status:"not_found"};
   return done?{status:"ready"}:outcome("generating",next);
  }catch{
   // Preserve previous successful pages; the next explicit resume retries only
   // the missing page. No raw provider errors, keys or prompts leave the server.
   const failed={...p,lease:null};
   if((await save("failed",snapshot(failed),reserved)).meta?.changes!==1)return {status:"not_found"};
   return outcome("failed",failed);
  }
 }catch{return {status:"unavailable"}}
}
