import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {applyCanvasPatch,EMPTY_SCENE,CANVAS_TOOL,CANVAS_TOOLS} from "../web-spa/src/friends/friendCanvasProtocol.mjs";
const node=(id,kind="cat",x=80)=>({id,kind,x,y:90,size:45});
test("canvas composes and edits local objects without mutating the previous scene",()=>{
 const first=applyCanvasPatch(EMPTY_SCENE,{action:"replace",background:"garden",nodes:[node("cat"),node("house","house",160)]});
 assert.equal(first.nodes.length,2);
 const second=applyCanvasPatch(first,{action:"upsert",nodes:[{...node("cat","cat",200),motion:"bounce"}]});
 assert.equal(second.nodes[0].x,200);
 assert.equal(first.nodes[0].x,80);
 assert.equal(second.nodes[1].id,"house");
 assert.equal(applyCanvasPatch(second,{action:"remove",ids:["house"]}).nodes.length,1);
 assert.deepEqual(applyCanvasPatch(second,{action:"clear"}),EMPTY_SCENE);
});
test("canvas rejects invalid shapes, nonfinite coordinates, duplicates and excessive patches",()=>{
 for(const n of [{...node("x"),kind:"<svg>"},{...node("x"),x:Infinity},{...node("x"),size:999},{...node("x"),color:"url(https://example.com)"},{...node("x"),motion:"spin-forever"},{...node("x","label"),text:"a".repeat(61)}]){
  assert.equal(applyCanvasPatch(EMPTY_SCENE,{action:"replace",nodes:[n]}),null);
 }
 assert.equal(applyCanvasPatch(EMPTY_SCENE,{action:"replace",nodes:[node("x"),node("x")]}),null);
 assert.equal(applyCanvasPatch(EMPTY_SCENE,{action:"replace",nodes:Array.from({length:17},(_,i)=>node("n"+i))}),null);
 const first=applyCanvasPatch(EMPTY_SCENE,{action:"replace",nodes:Array.from({length:16},(_,i)=>node("n"+i))});
 assert.equal(applyCanvasPatch(first,{action:"upsert",nodes:Array.from({length:9},(_,i)=>node("m"+i))}),null);
 assert.equal(CANVAS_TOOLS[0].functionDeclarations[0].name,CANVAS_TOOL);
});
test("explicit server-verified admin entry uses own key and never modifies guest tool grants",()=>{
 const read=p=>readFileSync("web-spa/src/"+p,"utf8");
 const page=read("friends/FriendLivePage.tsx"),gate=read("friends/FriendCanvasGate.tsx"),hook=read("friends/useFriendCanvas.tsx"),live=read("live/useLiveSession.ts");
 assert.match(page,/params.get\("canvas"\)==="1"&&!postId/);
 assert.match(gate,/checkAdminLiveAccess\(abort.signal\)/);
 assert.match(gate,/access==="allowed"&&geminiKey\(\)/);
 assert.match(hook,/if\(!enabled\)return \{config:base,policy:"",view:null\}/);
 assert.match(hook,/base.onToolCall\(call\)/);
 assert.doesNotMatch(live,/update_friend_canvas/);
});

test("admin canvas exposes wire diagnostics and a real model test request, not a sample render",()=>{
 const read=p=>readFileSync("web-spa/src/"+p,"utf8");
 const hook=read("friends/useFriendCanvas.tsx"),view=read("friends/FriendCanvasView.tsx"),conversation=read("friends/FriendLiveConversation.tsx");
 assert.match(hook,/event\.tools\.includes\(CANVAS_TOOL\)/);
 assert.match(hook,/onToolsUnavailable:\(\)=>setConnection\("unavailable"\)/);
 assert.match(hook,/setReceived\(n=>n\+1\)/);
 assert.match(hook,/setRejected\(n=>n\+1\)/);
 assert.match(hook,/applyCanvasPatch\(scene\.current,call\.args\)/);
 assert.match(view,/onClick=\{onTest\}/);
 assert.match(conversation,/canvas\.view\?\.\(\(\)=>live\.sendText/);
 assert.match(conversation,/Call update_friend_canvas now/);
});
