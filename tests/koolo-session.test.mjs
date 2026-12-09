import test from "node:test";
import assert from "node:assert/strict";
import {readSessionToken,isSessionTokenFormat,hashSessionToken,findValidSession} from "../server/koolo-session.mjs";
import {purchaseOrders} from "../server/koolo-purchase-status.mjs";
import {liveTestPage,paymentTestOwner} from "../server/koolo-ecpay-live-test.mjs";

const TOKEN="a".repeat(43);
const HASH="66d34fba71f8f450f7e45598853e53bfc23bbd129027cbb131a2f4ffd7878cd0";
const SQL="SELECT user_id FROM crew_auth_sessions WHERE token_hash=? AND expires_at>?";
const request=(cookie=TOKEN,host="https://koolo.app",method="GET")=>new Request(host+"/api/session",{method,headers:cookie?{Cookie:"__Host-crew_session="+cookie}:{}});
function dbFor(row){return {prepare(sql){assert.equal(sql,SQL);return {bind(hash,now){assert.equal(hash,HASH);assert.ok(Number.isInteger(now)&&now>0);return {async first(){return row}}}}}}}
const failure=Error("link_busy");
const broken={prepare(){throw failure}};
const ctx=(db,verifyAdmin=async()=>true,req=request())=>({request:req,env:{CREW_AUTH_DB:db},verifyAdmin});
async function expectResponse(response,status,body){assert.equal(response.status,status);assert.equal(await response.text(),body)}

test("session cookie parsing preserves missing, multiple and duplicate cookie rules",()=>{
 assert.equal(readSessionToken(request("")),"");
 const req=new Request("https://koolo.app",{headers:{Cookie:"other=1; __Host-crew_session="+TOKEN+"; __Host-crew_session=second"}});
 assert.equal(readSessionToken(req),TOKEN);
 assert.equal(readSessionToken(new Request("https://koolo.app",{headers:{Cookie:"other=1; __Host-crew_session=; __Host-crew_session="+TOKEN}})),"");
});
test("session token format is exactly 43 URL-safe characters",()=>{
 assert.equal(isSessionTokenFormat(TOKEN),true);
 assert.equal(isSessionTokenFormat("_-"+"Z".repeat(41)),true);
 for(const token of ["",TOKEN.slice(1),TOKEN+"a","!"+TOKEN.slice(1)])assert.equal(isSessionTokenFormat(token),false);
});
test("valid session binds exact SQL, digest and current integer seconds",async()=>{
 assert.equal(await hashSessionToken(TOKEN),HASH);
 const before=Math.floor(Date.now()/1000);
 const db={prepare(sql){assert.equal(sql,SQL);return {bind(hash,expires){assert.equal(hash,HASH);assert.ok(Number.isInteger(expires)&&expires>=before&&expires<=Math.floor(Date.now()/1000));return {async first(){return {user_id:"member"}}}}}}};
 assert.deepEqual(await findValidSession(db,TOKEN),{userId:"member",tokenHash:HASH});
});
test("session lookup distinguishes absent, non-string and empty-string user IDs",async()=>{
 for(const row of [null,{}, {user_id:17}])assert.equal(await findValidSession(dbFor(row),TOKEN),null);
 assert.deepEqual(await findValidSession(dbFor({user_id:""}),TOKEN),{userId:"",tokenHash:HASH});
});
test("session lookup propagates database errors unchanged",async()=>{
 await assert.rejects(findValidSession(broken,TOKEN),error=>error===failure);
 const db={prepare(){return {bind(){return {async first(){throw failure}}}}}};
 await assert.rejects(findValidSession(db,TOKEN),error=>error===failure);
});
test("purchase rejects malformed cookies before any database read",async()=>{
 let reads=0;const db={prepare(){reads++;throw failure}};
 await expectResponse(await purchaseOrders(ctx(db,undefined,request("short"))),401,'{"error":"LOGIN_REQUIRED"}');
 assert.equal(reads,0);
});
test("wallet and report reject malformed cookies before any database read",async()=>{
 const {voiceCreditStatus}=await import("../server/koolo-voice-credits.mjs");
 const {listFortuneReports}=await import("../server/koolo-fortune-reports.mjs");
 let reads=0;const db={prepare(){reads++;throw failure}};
 for(const endpoint of [voiceCreditStatus,listFortuneReports])await expectResponse(await endpoint(ctx(db,undefined,request("short"))),401,'{"error":"LOGIN_REQUIRED"}');
 assert.equal(reads,0);
});
test("lab session read failure is 503, but admin verification failure is 404",async()=>{
 const {labGet}=await import("../server/koolo-fortune-report-lab.mjs");
 await expectResponse(await labGet(ctx(broken)),503,'{"error":"UNAVAILABLE"}');
 await expectResponse(await labGet(ctx(dbFor({user_id:"member"}),async()=>{throw failure})),404,'{"error":"NOT_FOUND"}');
});
test("ecpay distinguishes invalid token, absent session, empty user and admin exception",async()=>{
 let checks=0;const verify=async()=>{checks++;return true};
 await expectResponse(await liveTestPage(ctx(broken,verify,request("short"))),401,"請先登入 Koolo");
 for(const row of [null,{user_id:""}])await expectResponse(await liveTestPage(ctx(dbFor(row),verify)),404,"Not found");
 assert.equal(checks,0);
 await expectResponse(await liveTestPage(ctx(dbFor({user_id:"member"}),async()=>{throw failure})),503,"Unavailable");
 await expectResponse(await liveTestPage(ctx(broken)),503,"Unavailable");
 await expectResponse(await liveTestPage(ctx(dbFor({user_id:"member"}),verify,request(TOKEN,"https://www.3sssi.com"))),404,"Not found");
 const db=dbFor({user_id:"member"});assert.deepEqual(await paymentTestOwner(ctx(db)),{db,uid:"member"});
});
test("account linking preserves unavailable and busy responses on session database failure",async()=>{
 const {linkInfo,linkConfirm}=await import("../server/crew-auth.mjs");
 await expectResponse(await linkInfo(ctx(broken)),503,'{"error":"Linking unavailable"}');
 const req=new Request("https://koolo.app/api/session",{method:"POST",headers:{Cookie:"__Host-crew_session="+TOKEN,Origin:"https://koolo.app"}});
 const response=await linkConfirm(ctx(broken,undefined,req));
 assert.equal(response.status,302);assert.equal(response.headers.get("Location"),"https://koolo.app/account?link=busy");
});
