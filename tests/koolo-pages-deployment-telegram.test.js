const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const source = fs.readFileSync(path.resolve(__dirname, "../functions/api/ops/pages-deployment.js"), "utf8");
const load = () => import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));
const env = {CREW_FEEDBACK_TG_BOT_TOKEN: "123456:" + "A".repeat(30), CREW_FEEDBACK_TG_CHAT_ID: "12345"};
const payload = {alert_type:"pages_event_alert",data:{project_id:"4463b8ef-5ea3-45db-9320-044e9d924e47",project_name:"magic76-github-io",environment:"ENVIRONMENT_PRODUCTION",event:"EVENT_DEPLOYMENT_SUCCESS",commit_hash:"abcdef1234567890",deployment_id:"14c05f85-27c0-46e0-a3ad-85447c33feec"}};
function req(body) {
  return new Request("https://koolo.app/api/ops/pages-deployment",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
}
test("Pages alerts notify only matching terminal production deployment events without a webhook secret", async () => {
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
