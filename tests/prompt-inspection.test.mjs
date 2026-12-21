import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const api=await import("data:text/javascript;base64,"+Buffer.from(stripTypeScriptTypes(read("web-spa/src/live/promptInspection.ts"),{mode:"strip"})).toString("base64"));
const catalog={blocks:[{id:"rule",source:"policy.ts",text:"STATIC RULE"},{id:"long",source:"policy.ts",text:"STATIC RULE LONG"}],roles:["zoe"],languages:["en"],voices:["Kore"],models:["model"],tools:["render_reply"]};
const setup={model:"model",voice:"Kore",system:"Alice private memory STATIC RULE LONG secret STATIC RULE STATIC RULE",opening:"private opening",tools:["render_reply","secret"]};
test("redaction retains only exact reviewed blocks, counts and order",()=>{
 const result=api.redactPrompt(setup.system,catalog.blocks);
 assert.equal(result.chars,setup.system.length);
 assert.equal(result.segments.reduce((n,v)=>n+v.chars,0),result.chars);
 assert.deepEqual(result.segments.filter(v=>v.id).map(v=>v.id),["long","rule","rule"]);
 assert.deepEqual(result.duplicates,["rule"]);
 assert.doesNotMatch(JSON.stringify(result),/Alice|secret|private/);
});
test("capture disabled by default, only supported routes, one shot, clears and masks metadata",()=>{
 api.clearPromptInspection();
 assert.equal(api.promptSetupObserver("teacher",undefined,"zoe","natural","en","en"),undefined);
 api.armPromptInspection(catalog);
 assert.equal(api.promptSetupObserver("fortune",undefined,"zoe","natural","en","en"),undefined);
 const capture=api.promptSetupObserver("friend-zoe","friend","secret","natural","en","private");
 assert.equal(typeof capture,"function");
 capture(setup);
 const result=api.promptInspectionState();
 assert.equal(result.armed,false);
 assert.equal(result.report.role,"[masked]");
 assert.equal(result.report.nativeLanguage,"[masked]");
 assert.deepEqual(result.report.tools,["render_reply","[masked]"]);
 assert.doesNotMatch(JSON.stringify(result),/Alice|secret|private opening/);
 capture({...setup,system:"STATIC RULE"});
 assert.equal(api.promptInspectionState().report.system.chars,setup.system.length);
 api.clearPromptInspection();
 assert.deepEqual(api.promptInspectionState(),{armed:false,report:null});
});
test("expired or superseded capture cannot write a report",()=>{
 api.clearPromptInspection();
 const original=Date.now;
 let now=1000;
 Date.now=()=>now;
 try{
  api.armPromptInspection(catalog);
  const expired=api.promptSetupObserver("teacher",undefined,"zoe","natural","en","en");
  now+=10*60*1000;
  expired(setup);
  assert.deepEqual(api.promptInspectionState(),{armed:false,report:null});
  api.armPromptInspection(catalog);
  const stale=api.promptSetupObserver("teacher",undefined,"zoe","natural","en","en");
  api.armPromptInspection(catalog);stale(setup);
  assert.equal(api.promptInspectionState().report,null);
  api.promptSetupObserver("teacher",undefined,"zoe","natural","en","en")(setup);
  now+=10*60*1000;
  assert.equal(api.promptInspectionState().report,null);
 }finally{Date.now=original;api.clearPromptInspection();}
});
test("admin page is lazy and verifies access; setup observer is local and optional",()=>{
 const app=read("web-spa/src/App.tsx"),page=read("web-spa/src/analytics/PromptInspectorPage.tsx"),hook=read("web-spa/src/live/useLiveSession.ts"),runtime=read("crew-live.js"),source=read("web-spa/src/live/promptInspection.ts");
 const adminRoutes=read("web-spa/src/analytics/AdminRoutes.tsx");
 assert.match(app,/const AdminRoutes=lazy/);
 assert.match(app,/path="\/usage\/prompts" element=\{<AdminRoutes page="prompts"\/>\}/);
 assert.match(adminRoutes,/const PromptInspectorPage=lazy/);
 assert.match(adminRoutes,/prompts:PromptInspectorPage/);
 assert.match(page,/fetch\("\/api\/usage\/admin"/);
 assert.match(page,/access==="allowed"\?<Inspector\/>/);
 assert.match(read("web-spa/src/analytics/UsageDashboardPage.tsx"),/\{view==="tools"&&data&&<>[^}]*<a href="\/usage\/prompts"/);
 assert.match(hook,/onPromptSetup:promptSetupObserver\(/);
 assert.match(runtime,/if\(self\.options\.onPromptSetup\)\{try\{self\.options\.onPromptSetup/);
 assert.doesNotMatch(source,/localStorage|sessionStorage|fetch\(|console\.|window\./);
});
test("dynamic candidate builders receive only allowlisted metadata",()=>{
 api.clearPromptInspection();
 let received;
 api.armPromptInspection({...catalog,blocksFor:(...args)=>{received=args;return [{id:"extra",source:"policy.ts",text:"SAFE DYNAMIC RULE"}]}});
 api.promptSetupObserver("teacher",undefined,"unknown-person","natural","en","unknown-native")({...setup,system:"private SAFE DYNAMIC RULE"});
 assert.deepEqual(received,["teacher","[masked]","en","[masked]"]);
 assert.equal(api.promptInspectionState().report.system.segments.at(-1).text,"SAFE DYNAMIC RULE");
 api.clearPromptInspection();
});

test("diagnostics count memory sections without retaining the private contents",()=>{
 const privateText="[SAVED TOPIC SOURCE ATTRIBUTION] private secret\n[END FRIEND TOPIC MEMORY]";
 const result=api.redactPrompt("STATIC RULE "+privateText,catalog.blocks);
 assert.equal(result.memoryChars.friendTopics,privateText.length);
 assert.equal(JSON.stringify(result).includes("private secret"),false);
 assert.deepEqual(api.redactPrompt("STATIC RULE",catalog.blocks).memoryChars,{});
});
test("scene review reads only authored rules and keeps one-call diagnosis separate",()=>{
 const page=read("web-spa/src/analytics/PromptInspectorPage.tsx");
 const scene=read("web-spa/src/analytics/PromptSceneReview.tsx");
 for(const title of ["一般老師","課程","畫面學英文","朗讀糾音","AI 朋友"])assert.ok(scene.includes('title:"'+title+'"'),title);
 for(const label of ["意圖","應該","不應該","驗收例","實際規則與來源"])assert.ok(scene.includes(label),label);
 assert.match(page,/return capture\.armed\|\|capture\.report!==null/);
 assert.match(page,/diagnostics\?<CallDiagnostics\/>:<Suspense[^>]+>.*<PromptSceneReview\/>/);
 assert.doesNotMatch(scene,/promptInspection|fetch\(|localStorage|sessionStorage|liveCoursePolicy\(|pictureEnglishMaterial\(/);
 assert.match(read("web-spa/src/teacher/liveCourseGuide.ts"),/\n  GUIDED_COURSE_TURN_RULES,/);
 assert.match(read("web-spa/src/teacher/pictureEnglishMvp.ts"),/policy:PICTURE_ENGLISH_TEACHING_RULES\+/);
});
