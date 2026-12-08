const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const source = fs.readFileSync(path.resolve(__dirname, "../functions/api/ops/pages-deployment.js"), "utf8");
const load = () => import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
const SECRET = "test-cf-pages-webhook-secret-1234";
const env = {CREW_FEEDBACK_TG_BOT_TOKEN: "123456:" + "A".repeat(30), CREW_FEEDBACK_TG_CHAT_ID: "12345", CF_PAGES_WEBHOOK_SECRET: SECRET};
const payload = {alert_type:"pages_event_alert",data:{project_id:"4463b8ef-5ea3-45db-9320-044e9d924e47",project_name:"magic76-github-io",environment:"ENVIRONMENT_PRODUCTION",event:"EVENT_DEPLOYMENT_SUCCESS",commit_hash:"abcdef1234567890",deployment_id:"14c05f85-27c0-46e0-a3ad-85447c33feec"}};
function req(body, secret = SECRET) {
  const headers = {"Content-Type":"application/json"};
  if (secret !== null) headers["cf-webhook-auth"] = secret;
  return new Request("https://koolo.app/api/ops/pages-deployment",{method:"POST",headers,body:JSON.stringify(body)});
}
test("Pages alerts fail closed without a configured secret or valid cf-webhook-auth header", async () => {
  const {onRequest}=await load();
  let calls=0;const original=globalThis.fetch;
  globalThis.fetch=async ()=>{calls++;return Response.json({ok:true});};
  try {
    assert.equal((await onRequest({request:req(payload),env:{...env,CF_PAGES_WEBHOOK_SECRET:undefined}})).status,503);
    assert.equal((await onRequest({request:req(payload),env:{...env,CF_PAGES_WEBHOOK_SECRET:"too-short"}})).status,503);
    assert.equal((await onRequest({request:req(payload,null),env})).status,401);
    assert.equal((await onRequest({request:req(payload,"wrong-secret-value-1234"),env})).status,401);
    assert.equal(calls,0);
  } finally {globalThis.fetch=original;}
});
test("Pages alerts notify only matching terminal production deployment events with valid webhook auth", async () => {
  const {onRequest}=await load();
  const calls=[];const original=globalThis.fetch;
  globalThis.fetch=async (url,options)=>{calls.push(JSON.parse(options.body));return Response.json({ok:true});};
  try {
    for(const patch of [{environment:"ENVIRONMENT_PREVIEW"},{event:"EVENT_DEPLOYMENT_STARTED"},{project_id:"wrong"}]) {
      assert.equal((await onRequest({request:req({...payload,data:{...payload.data,...patch}}),env})).status,204);
    }
    assert.equal(calls.length,0);
    assert.equal((await onRequest({request:req(payload),env})).status,204);
    assert.match(calls[0].text,/正式站部署成功/);
    assert.doesNotMatch(calls[0].text,/https:\/\/koolo\.app/);
    assert.equal(calls[0].text.match(/https:\/\//g).length,1);
    assert.match(calls[0].text,/https:\/\/dash\.cloudflare\.com\/.*14c05f85-27c0-46e0-a3ad-85447c33feec/);
    assert.equal((await onRequest({request:req({...payload,data:{...payload.data,event:"EVENT_DEPLOYMENT_FAILED"}}),env})).status,204);
    assert.match(calls[1].text,/正式站部署失敗/);
    assert.doesNotMatch(calls[1].text,/https:\/\/koolo\.app/);
    assert.equal(calls[1].text.match(/https:\/\//g).length,1);
    assert.match(calls[1].text,/https:\/\/dash\.cloudflare\.com\/.*14c05f85-27c0-46e0-a3ad-85447c33feec/);
    globalThis.fetch=async()=>Response.json({ok:false});
    assert.equal((await onRequest({request:req(payload),env})).status,502);
  } finally {globalThis.fetch=original;}
});

test("Pages alerts include an optional squash PR subject without querying another service", async () => {
  const {onRequest}=await load();
  const calls=[];const original=globalThis.fetch;
  globalThis.fetch=async (url,options)=>{
    assert.match(url,/^https:\/\/api\.telegram\.org\/bot/);
    calls.push(JSON.parse(options.body));
    return Response.json({ok:true});
  };
  const subject="修復使用統計 HTTP 502 [KOOLO_CI_20261206_AA47AC85] (#1393)";
  try {
    for(const event of ["EVENT_DEPLOYMENT_SUCCESS","EVENT_DEPLOYMENT_FAILED"]) {
      assert.equal((await onRequest({request:req({...payload,data:{...payload.data,event,commit_message:subject+"\n\n* private body https://example.com"}}),env})).status,204);
      const text=calls.at(-1).text;
      assert.equal(text.split("\n")[0],"修復使用統計 HTTP 502 [KOOLO_CI_20261206_AA47AC85]");
      assert.match(text,/PR #1393｜Koolo｜正式站部署(?:成功|失敗)/);
      assert.match(text,/Commit: abcdef123456/);
      assert.equal(text.match(/https:\/\//g).length,1);
      assert.doesNotMatch(text,/private body|example\.com/);
    }
    for(const patch of [{},{commit_message:42},{commit_message:"ordinary commit"},{commit_message:"https://example.com "+subject},{commit_message:"example.com "+subject},{commit_message:"@example "+subject},{commit_message:"\u202e"+subject},{commit_message:"x".repeat(301)+subject},{commit_message:subject,commit_hash:"invalid"}]) {
      assert.equal((await onRequest({request:req({...payload,data:{...payload.data,...patch}}),env})).status,204);
      assert.equal(calls.at(-1).text.split("\n")[0],"🚀 Koolo｜正式站部署成功");
      assert.equal(calls.at(-1).text.match(/https:\/\//g).length,1);
    }
    assert.equal(calls.length,11);
  } finally {globalThis.fetch=original;}
});
