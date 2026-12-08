import {fortuneBackgroundStart,FORTUNE_RECHECK_SEC} from "./koolo-fortune-background-config.mjs";
import {
 advancePaidBook,queuePaidBook,PAID_BOOK_VERSION,TAROT_BOOK_VERSION,VEDIC_BOOK_VERSION,paidBookProgress,
 paidBookPartsForMode,paidBookPartTitle,isAcceptanceBookSku
} from "./koolo-paid-book.mjs";
import {normalizePaidModeBookFacts,normalizeBook28Facts,forecastMonths,forecastRange} from "./koolo-fortune-lab-core.mjs";
import {productOrderNo} from "./koolo-newebpay-orders.mjs";
import {writePaidEvent} from "./koolo-fortune-paid-analytics.mjs";
/** Paid report bookshelf and explicitly requested chapter generation. */
const ORIGINS=new Set(["https://koolo.app","https://www.3sssi.com","https://fortune.koolo.app"]);
const BOOK_MUTATION_ORIGINS=new Set(["https://koolo.app","https://fortune.koolo.app"]);
const sameBookOrigin=request=>{const origin=new URL(request.url).origin;return BOOK_MUTATION_ORIGINS.has(origin)&&request.headers.get("Origin")===origin};
const SESSION="__Host-crew_session";
function safeOrderNo(id){try{return productOrderNo(id)}catch{return ""}}
const VERSION_MODE={[PAID_BOOK_VERSION]:"bazi",[TAROT_BOOK_VERSION]:"tarot",[VEDIC_BOOK_VERSION]:"vedic"};
const response=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{
 "Content-Type":"application/json; charset=utf-8","Cache-Control":"private, no-store",
 "Pragma":"no-cache","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","Vary":"Cookie"
}});
const hash=async token=>{
 const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
 return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,"0")).join("");
};
export async function fortuneReportOwner({request,env}){
 let origin;try{origin=new URL(request.url).origin}catch{return {error:response({error:"NOT_FOUND"},404)}}
 if(!ORIGINS.has(origin))return {error:response({error:"NOT_FOUND"},404)};
 if(!env?.CREW_AUTH_DB)return {error:response({error:"REPORTS_UNAVAILABLE"},503)};
 const prefix=SESSION+"=";
 const token=(request.headers.get("Cookie")||"").split(";").map(v=>v.trim()).find(v=>v.startsWith(prefix))?.slice(prefix.length)||"";
 if(!/^[A-Za-z0-9_-]{43}$/.test(token))return {error:response({error:"LOGIN_REQUIRED"},401)};
 try{
  const user=await env.CREW_AUTH_DB.prepare("SELECT user_id FROM crew_auth_sessions WHERE token_hash=? AND expires_at>?")
   .bind(await hash(token),Math.floor(Date.now()/1000)).first();
  if(typeof user?.user_id!=="string")return {error:response({error:"LOGIN_REQUIRED"},401)};
  return {db:env.CREW_AUTH_DB,userId:user.user_id};
 }catch{return {error:response({error:"REPORTS_UNAVAILABLE"},503)}}
}
/** A completed report must be an immutable structured snapshot of plain text. */
export function safeReportContent(raw,version,mode){
 if(typeof raw!=="string"||raw.length>131072)return null;
 let value;try{value=JSON.parse(raw)}catch{return null}
 if(!value||typeof value!=="object"||!Array.isArray(value.sections)||value.sections.length<1)return null;
 const expectedMode=VERSION_MODE[version];
 const paid=Boolean(expectedMode),actualMode=mode===undefined?expectedMode:mode;
 const legacyModeBook=paid&&expectedMode!=="bazi"&&value.sections.length===6;
 if(paid&&(actualMode!==expectedMode||(!legacyModeBook&&value.sections.length!==paidBookPartsForMode(expectedMode).length)))return null;
 if(!paid&&value.sections.length>20)return null;
 const parts=paid?paidBookPartsForMode(expectedMode):[];
 const sections=[];
 for(const [index,part] of value.sections.entries()){
  if(!part||typeof part!=="object"||typeof part.title!=="string"||typeof part.body!=="string"||
   part.title.length<1||part.title.length>120||part.body.length<1||part.body.length>10000)return null;
  if(paid&&(part.title!==paidBookPartTitle(expectedMode,parts[index],value.facts)||part.body.trim().length<150||part.body.trim().length>280))return null;
  sections.push({title:part.title,body:part.body});
 }
 // Older immutable snapshots have no chart facts. Do not infer placements from generated prose.
 const stored=value.facts;
 // Revalidate immutable BaZi facts against their original reference year, not today.
 // Older completed rows with sections only remain readable, without invented charts.
 const bazi=expectedMode==="bazi"&&stored?.mode==="bazi"&&Number.isInteger(stored.annual?.[0]?.year)
  ?normalizeBook28Facts({...stored,dayMasterElement:stored.element,luck:{ganZhi:stored.luck}},stored.annual[0].year):null;
 const f=expectedMode==="tarot"||expectedMode==="vedic"?normalizePaidModeBookFacts(stored,expectedMode):null;
 const period=p=>p?{lord:p.lord,startDate:p.startDate,endDate:p.endDate}:null;
 const visualFacts=bazi?{mode:"bazi",fourPillars:bazi.fourPillars,dayMaster:bazi.dayMaster,strength:bazi.strength,weighted:bazi.weighted,
  annual:bazi.annual.map(({year,ganZhi,stemTenGod,luckPillar})=>({year,ganZhi,stemTenGod,luckPillar})),luckPillars:bazi.luckPillars
 }:f?.mode==="tarot"?{
  mode:"tarot",lifePathNumber:f.lifePathNumber,lifePathDisplay:f.lifePathDisplay,personalityCardNumber:f.personalityCardNumber,personalityCardName:f.personalityCardName,
  soulCardNumber:f.soulCardNumber,soulCardName:f.soulCardName,attitudeNumber:f.attitudeNumber,personalYearCalendarYear:f.personalYearCalendarYear,personalYear:f.personalYear,personalYearCardName:f.personalYearCardName
 }:f?.mode==="vedic"?{
  mode:"vedic",lagnaSign:f.lagnaSign,moonSign:f.moonSign,sunSign:f.sunSign,
  planets:f.planets.map(({name,sign,house,retrograde})=>({name,sign,house,retrograde})),
  houses:f.houses.map(({house,sign})=>({house,sign})),
  mahadashaTimeline:f.mahadashaTimeline.map(period),currentMahadasha:period(f.currentMahadasha),currentAntardasha:period(f.currentAntardasha)
 }:null;
 const normalized=bazi?{...bazi,mode:"bazi"}:f;
 if(stored?.forecastStart&&!normalized)return null;
 return {sections,...(visualFacts?{visualFacts:{...visualFacts,...(normalized?.forecastStart?{forecastStart:normalized.forecastStart,forecastRange:forecastRange(normalized),forecastMonths:forecastMonths(normalized)}:{})}}:{})};
}
export async function listFortuneReports(context){
 const auth=await fortuneReportOwner(context);if(auth.error)return auth.error;
 try{
  const result=await auth.db.prepare(
   "SELECT r.id,r.mode,r.title,r.status,r.version,r.created_at,r.updated_at,o.id AS order_id,o.amount_twd,o.product_id,o.paid_at,"+
   "CASE WHEN r.status IN ('generating','failed') THEN r.content_json ELSE NULL END AS content_json "+
   "FROM koolo_fortune_reports r JOIN koolo_billing_orders o ON o.id=r.order_id AND o.user_id=r.user_id "+
   "WHERE r.user_id=? AND o.status='paid' AND o.product_kind='fortune_report' AND r.status IN ('ready','generating','failed') "+
   "ORDER BY r.created_at DESC LIMIT 100"
  ).bind(auth.userId).all();
  return response({items:(result.results||[]).map(r=>{
   const progress=paidBookProgress(r.content_json),start=fortuneBackgroundStart(context.env);
   const activity=Math.max(Number(r.updated_at)||0,Number(r.paid_at)||0);
   const background=Boolean(progress&&start&&activity>=start);
   const retryAvailable=background&&r.status==="generating"&&!progress.busy&&Math.floor(Date.now()/1000)-activity>=FORTUNE_RECHECK_SEC;
   return {id:String(r.id),mode:String(r.mode),title:String(r.title),status:String(r.status),
    version:String(r.version),createdAt:Number(r.created_at),updatedAt:Number(r.updated_at),
    amountTwd:Number(r.amount_twd)||0,orderNo:safeOrderNo(r.order_id),
    ...(progress?{progress,...(background?{background:true,retryAvailable}:{})}:{})};
  })});
 }catch{return response({error:"REPORTS_UNAVAILABLE"},503)}
}
export async function readFortuneReport(context){
 const auth=await fortuneReportOwner(context);if(auth.error)return auth.error;
 const id=context.params?.id;
 if(typeof id!=="string"||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id))return response({error:"REPORT_NOT_FOUND"},404);
 try{
  const report=await auth.db.prepare(
   "SELECT r.id,r.mode,r.title,r.version,r.content_json,r.created_at,o.id AS order_id,o.amount_twd,o.product_id "+
   "FROM koolo_fortune_reports r JOIN koolo_billing_orders o ON o.id=r.order_id AND o.user_id=r.user_id "+
   "WHERE r.id=? AND r.user_id=? AND r.status='ready' AND o.status='paid' AND o.product_kind='fortune_report' LIMIT 1"
  ).bind(id,auth.userId).first();
  if(!report)return response({error:"REPORT_NOT_FOUND"},404);
  const content=safeReportContent(report.content_json,report.version,report.mode);
  if(!content)return response({error:"REPORTS_UNAVAILABLE"},503);
  writePaidEvent(context.env,"fortune_paid_reader_opened",{mode:String(report.mode),amountTwd:Number(report.amount_twd)||0,orderId:String(report.order_id),adminTest:isAcceptanceBookSku(String(report.product_id))});
  return response({report:{id:String(report.id),mode:String(report.mode),title:String(report.title),
   version:String(report.version),createdAt:Number(report.created_at),amountTwd:Number(report.amount_twd)||0,
   orderNo:safeOrderNo(report.order_id),adminTest:isAcceptanceBookSku(String(report.product_id)),sections:content.sections,...(content.visualFacts?{visualFacts:content.visualFacts}:{})}});
 }catch{return response({error:"REPORTS_UNAVAILABLE"},503)}
}
// Existing report URL, explicit POST only. No request-supplied facts or product ID.

/** Record an explicit user-initiated print / Save-as-PDF action for a paid report. */
export async function trackFortuneReportPdf(context){
 if(context.request.method!=="POST"||!sameBookOrigin(context.request))
  return response({error:"BAD_ORIGIN"},403);
 const auth=await fortuneReportOwner(context);if(auth.error)return auth.error;
 const id=context.params?.id;
 if(typeof id!=="string"||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id))return response({error:"REPORT_NOT_FOUND"},404);
 try{
  const report=await auth.db.prepare(
   "SELECT r.id,r.mode,r.version,r.content_json,o.id AS order_id,o.amount_twd,o.product_id "+
   "FROM koolo_fortune_reports r JOIN koolo_billing_orders o ON o.id=r.order_id AND o.user_id=r.user_id "+
   "WHERE r.id=? AND r.user_id=? AND r.status='ready' AND o.status='paid' AND o.product_kind='fortune_report' LIMIT 1"
  ).bind(id,auth.userId).first();
  if(!report||!safeReportContent(report.content_json,report.version,report.mode))return response({error:"REPORT_NOT_FOUND"},404);
  writePaidEvent(context.env,"fortune_paid_pdf_downloaded",{mode:String(report.mode),amountTwd:Number(report.amount_twd)||0,
   orderId:String(report.order_id),adminTest:isAcceptanceBookSku(String(report.product_id))});
  return new Response(null,{status:204,headers:{"Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"}});
 }catch{return response({error:"REPORTS_UNAVAILABLE"},503)}
}

export async function advanceFortuneReport(context){
 if(context.request.method!=="POST"||!sameBookOrigin(context.request))return response({error:"BAD_ORIGIN"},403);
 const auth=await fortuneReportOwner(context);if(auth.error)return auth.error;
 const advance=fortuneBackgroundStart(context.env)?queuePaidBook:advancePaidBook;
 const result=await advance({db:auth.db,userId:auth.userId,reportId:context.params?.id,env:context.env});
 if(result.status==="not_found")return response({error:"REPORT_NOT_FOUND"},404);
 if(result.status==="unavailable"||result.status==="key_unavailable")return response({error:"REPORTS_UNAVAILABLE"},503);
 return response(result,result.status==="generating"||result.status==="busy"?202:200);
}
