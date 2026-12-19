const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");
const strip=path=>stripTypeScriptTypes(fs.readFileSync(path,"utf8").replace(/^import .*;\s*$/gm,""),{mode:"strip"}).replace(/^export /gm,"");
const primary=new Function(strip("web-spa/src/runtime/primaryNavigation.ts")+"\nreturn isPrimaryRoute;")();
const api=new Function("isPrimaryRoute",strip("web-spa/src/runtime/androidBack.ts")+"\nreturn {androidBackDestination,dispatchAndroidBack,interceptAndroidCallBack};")(primary);
const route=(path,search="",detail=false,idx=5)=>api.androidBackDestination(path,search,detail,idx);
test("Android back: home exits only in native shell, tab roots return home, details use history",()=>{
 assert.equal(route("/"),"exit");
 assert.equal(route("/","?utm_source=test"),"exit");
 for(const path of ["/learn","/me","/adventure","/explore","/chat","/games"])assert.equal(route(path),"home");
 assert.equal(route("/learn/plan"),"previous");
 assert.equal(route("/chat","?custom=1"),"previous");
 assert.equal(route("/chat","",true),"previous");
 assert.equal(route("/teacher/course/grammar","",false,0),"home");
 assert.equal(route("/teacher/course/grammar","",false,undefined),"previous");
 assert.equal(api.androidBackDestination("/teacher/course/grammar","",false,undefined),"home");
});
test("Android back: modal before call before route, root is not consumed",()=>{
 function run(modal,call,dest){
  const event=new Event("back",{cancelable:true}),steps=[];
  api.dispatchAndroidBack(event,()=>{steps.push("modal");return modal},()=>{steps.push("call");return call},()=>{steps.push("route");return dest},()=>steps.push("home"),()=>steps.push("previous"));
  return {consumed:event.defaultPrevented,steps};
 }
 assert.deepEqual(run(true,true,"previous"),{consumed:true,steps:["modal"]});
 assert.deepEqual(run(false,true,"previous"),{consumed:true,steps:["modal","call"]});
 assert.deepEqual(run(false,false,"previous"),{consumed:true,steps:["modal","call","route","previous"]});
 assert.deepEqual(run(false,false,"home"),{consumed:true,steps:["modal","call","route","home"]});
 assert.deepEqual(run(false,false,"exit"),{consumed:false,steps:["modal","call","route"]});
});
test("Android back: confirmation uses original end once; settlement cannot be skipped",()=>{
 let prompts=0,ends=0;const confirm=()=>{prompts++;return true},end=()=>{ends++};
 const event=new Event("call",{cancelable:true});
 api.interceptAndroidCallBack(event,"listening",confirm,end);
 api.interceptAndroidCallBack(event,"listening",confirm,end);
 assert.equal(prompts,1);assert.equal(ends,1);assert.equal(event.defaultPrevented,true);
 const cancelled=new Event("call",{cancelable:true});
 api.interceptAndroidCallBack(cancelled,"speaking",()=>false,end);
 assert.equal(cancelled.defaultPrevented,true);assert.equal(ends,1);
 for(const state of ["ending","reporting"]){const event=new Event("call",{cancelable:true});api.interceptAndroidCallBack(event,state,confirm,end);assert.equal(event.defaultPrevented,true)}
 assert.equal(prompts,1);assert.equal(ends,1);
 const idle=new Event("call",{cancelable:true});api.interceptAndroidCallBack(idle,"idle",confirm,end);assert.equal(idle.defaultPrevented,false);
});
test("Android-only listeners and existing call end actions are connected",()=>{
 const read=path=>fs.readFileSync(path,"utf8");
 const source=read("web-spa/src/runtime/androidBack.ts");
 assert.equal((source.match(/if\(!isCrewAndroidShell\(\)\)return;/g)||[]).length,2);
 assert.match(source,/removeEventListener\(BACK,back\)/);
 assert.match(source,/removeEventListener\(CALL_BACK,back\)/);
 assert.match(read("web-spa/src/App.tsx"),/useAndroidBackNavigation\(\)/);
 assert.match(read("web-spa/src/friends/FriendCallControls.tsx"),/useAndroidCallBack\(live.state,onEnd,/);
 assert.match(read("web-spa/src/live/LiveControls.tsx"),/useAndroidCallBack\(live.state,onEnd\?\?/);
 assert.match(read("web-spa/src/teacher/EnglishAssessmentPage.tsx"),/<FriendCallControls live=\{live\} onEnd=\{finish\}/);
 assert.doesNotMatch(read("web-spa/src/teacher/EnglishAssessmentPage.tsx"),/useAndroidCallBack/);
 assert.match(read("web-spa/src/friends/FriendCallControls.tsx"),/label=\{endLabel\}/);
});
