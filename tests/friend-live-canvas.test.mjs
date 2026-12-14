import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createCanvasPlayback,createCanvasReview,canvasReviewKey} from "../web-spa/src/friends/friendCanvasPlayback.mjs";
import {applyCanvasPatch,compileCanvasCommand,EMPTY_SCENE,KINDS,CANVAS_TOOL,CANVAS_TOOLS,CAFE_SCENE,CAFE_TOOLS,compileCafeCommand,cafeSummary} from "../web-spa/src/friends/friendCanvasProtocol.mjs";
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
 assert.match(hook,/compileCanvasCommand\(scene\.current,call\.args,/);
 assert.match(view,/onClick=\{onTest\}/);
 assert.match(conversation,/canvas\.view\?\.\(prompt=>live\.sendText\(languageDirective\+prompt,false\)/);
 assert.match(hook,/Call update_friend_canvas now/);
 assert.match(view,/onClick=\{onSequenceTest\}/);
 assert.match(hook,/action sequence/);
});

test("canvas accepts diverse illustrated parts and independent character attributes",()=>{
 assert.ok(KINDS.length>=40 && KINDS.length<=60);
 assert.equal(new Set(KINDS).size,KINDS.length);
 for (const kind of KINDS) {
  const part=kind==="label"?{...node("part",kind),text:"已完成"}:node("part",kind);
  if (kind==="drawing") part.strokes=[{d:"M0 0L10 10"}];
  assert.ok(compileCanvasCommand(EMPTY_SCENE,{action:"replace",nodes:[part]}),kind);
 }
 const person={...node("friend","person"),pose:"sit",hair:"curly",outfit:"suit",expression:"worried"};
 const [frame]=compileCanvasCommand(EMPTY_SCENE,{action:"replace",nodes:[person]});
 assert.equal(frame.scene.nodes[0].expression,"worried");
 assert.equal(frame.scene.nodes[0].pose,"sit");
 assert.equal(frame.scene.nodes[0].hair,"curly");
 assert.equal(frame.scene.nodes[0].outfit,"suit");
 assert.equal(compileCanvasCommand(EMPTY_SCENE,{action:"replace",nodes:[{...person,pose:"script"}]}),null);
 assert.equal(compileCanvasCommand(EMPTY_SCENE,{action:"replace",nodes:[{...node("cat"),outfit:"suit"}]}),null);
});

test("one sequence compiles stable IDs and persistent transforms without mutating earlier beats",()=>{
 const steps=[
  {action:"replace",nodes:[{...node("person","person"),expression:"worried"},node("cat")],duration:300},
  {animations:[{effect:"move",id:"cat",x:135,y:45,duration:450},{effect:"expression",id:"person",expression:"happy"}],duration:350},
  {background:"night",animations:[{effect:"fall",id:"cat",x:140,y:115},{effect:"camera",x:140,y:95,zoom:2}]},
  {animations:[{effect:"grow",id:"cat",size:90},{effect:"fade",id:"person",opacity:0.25}]}
 ];
 const frames=compileCanvasCommand(EMPTY_SCENE,{action:"sequence",steps});
 assert.equal(frames.length,4);
 assert.equal(frames[0].scene.nodes[1].x,80);
 assert.equal(frames[1].scene.nodes[1].x,135);
 assert.equal(frames[1].animations[0].from.x,80);
 assert.equal(frames[1].scene.nodes[0].expression,"happy");
 assert.equal(frames[1].duration,450);
 assert.equal(frames[2].scene.nodes[1].y,115);
 assert.equal(frames[2].scene.background,"night");
 assert.deepEqual(frames[2].animations[1].fromCamera,{x:160,y:90,zoom:1});
 assert.deepEqual(frames[3].scene.camera,{x:140,y:95,zoom:2});
 assert.equal(frames[3].scene.nodes[0].opacity,0.25);
 assert.equal(frames[3].scene.nodes[1].size,90);
 assert.equal(frames[3].scene.nodes[1].id,"cat");
 assert.equal(EMPTY_SCENE.nodes.length,0);
});

test("invalid sequence beats reject the whole command and all limits apply before playback",()=>{
 const first={action:"replace",nodes:[node("cat")]};
 const effects=[
  {effect:"move",id:"missing",x:100,y:100},
  {effect:"move",id:"cat",x:-1,y:100},
  {effect:"camera",x:160,y:90,zoom:10},
  {effect:"fade",id:"cat",opacity:1.5},
  {effect:"grow",id:"cat",size:38},
  {effect:"fall",id:"cat",x:80,y:70},
  {effect:"expression",id:"cat",expression:"happy"},
  {effect:"shake",id:"cat",duration:Infinity},
  {effect:"pulse",id:"cat",svg:"<script/>"}
 ];
 for (const animation of effects) {
  assert.equal(compileCanvasCommand(EMPTY_SCENE,{action:"sequence",steps:[first,{animations:[animation]}]}),null);
 }
 const duplicate={animations:[{effect:"shake",id:"cat"},{effect:"pulse",id:"cat"}]};
 assert.equal(compileCanvasCommand(EMPTY_SCENE,{action:"sequence",steps:[first,duplicate]}),null);
 assert.equal(compileCanvasCommand(EMPTY_SCENE,{action:"sequence",steps:[first,{...first,duration:2601}]}),null);
 assert.equal(compileCanvasCommand(EMPTY_SCENE,{action:"sequence",steps:[first]}),null);
 assert.equal(compileCanvasCommand(EMPTY_SCENE,{action:"sequence",steps:Array(5).fill(first)}),null);
 const crowded={action:"replace",nodes:Array.from({length:16},(_,i)=>({
  ...node("multibyte_label_"+i,"label"),
  text:"𠮷".repeat(30),
  x:123.1234567,y:123.1234567,size:23.1234567,rotation:123.1234567,
  opacity:0.7777777,motion:"bounce",color:"purple"
 }))};
 assert.equal(compileCanvasCommand(EMPTY_SCENE,{action:"sequence",steps:Array(4).fill(crowded)}),null);
 assert.equal(EMPTY_SCENE.nodes.length,0);
});

test("playback shows frames in order and discards queued frames on replacement or cancellation",t=>{
 t.mock.timers.enable({apis:["setTimeout"]});
 const shown=[];
 const player=createCanvasPlayback(frame=>shown.push(frame.scene.title));
 const frame=title=>({scene:{...EMPTY_SCENE,title},duration:350,animations:[]});
 player.play([frame("first"),frame("second"),frame("stale")]);
 assert.deepEqual(shown,["first"]);
 t.mock.timers.tick(349);
 assert.deepEqual(shown,["first"]);
 t.mock.timers.tick(1);
 assert.deepEqual(shown,["first","second"]);
 player.play([frame("replacement"),frame("also stale")]);
 t.mock.timers.tick(200);
 player.cancel();
 t.mock.timers.tick(2000);
 assert.deepEqual(shown,["first","second","replacement"]);
 player.play([frame("new session")]);
 assert.deepEqual(shown,["first","second","replacement","new session"]);
});

test("canvas adds full nodes and edits existing objects with just the changed fields",()=>{
 const scene=applyCanvasPatch(EMPTY_SCENE,{action:"replace",nodes:[node("cat")]});
 const [frame]=compileCanvasCommand(scene,{action:"upsert",nodes:[
  {id:"cat",x:115},
  {...node("dog","dog"),motion:"bounce"},
  node("tree","tree")
 ]});
 assert.deepEqual(frame.scene.nodes.map(item=>item.kind),["cat","dog","tree"]);
 assert.equal(frame.scene.nodes[0].x,115);
 assert.equal(frame.scene.nodes[0].size,scene.nodes[0].size);
 assert.equal(scene.nodes[0].x,80);
});

test("canvas rejections identify the failing sequence step without exposing raw payload",()=>{
 const issues=[];
 const frames=compileCanvasCommand(EMPTY_SCENE,{action:"sequence",steps:[
  {action:"replace",nodes:[node("cat")]},
  {action:"upsert",nodes:[{id:"dog",kind:"dog",x:100,y:130}]}
 ]},issue=>issues.push(issue));
 assert.equal(frames,null);
 assert.match(issues[0],/^steps\[1\]\. nodes\[0\]\.size:/);
 assert.equal(EMPTY_SCENE.nodes.length,0);
});

test("visual review waits for a completed drawing, deduplicates and caps two rounds per user request",()=>{
 const review=createCanvasReview();
 const a=applyCanvasPatch(EMPTY_SCENE,{action:"replace",nodes:[node("cat")]});
 const b=applyCanvasPatch(a,{action:"upsert",nodes:[{id:"cat",x:110}]});
 const c=applyCanvasPatch(b,{action:"upsert",nodes:[{id:"cat",x:140}]});
 assert.equal(review.completeTurn(),null);
 review.queue(EMPTY_SCENE,a,1500);
 const first=review.completeTurn();
 assert.equal(first.round,1);
 assert.equal(first.settleAt,1500);
 assert.equal(first.key,canvasReviewKey(a));
 assert.equal(review.finish(first,true),true);
 assert.equal(review.finish(first,true),false);
 review.queue(a,{...a,title:"new caption"},2000);
 assert.equal(review.completeTurn(),null);
 review.queue(a,b,2300);
 const second=review.completeTurn();
 assert.equal(second.round,2);
 assert.equal(review.finish(second,true),true);
 review.queue(b,c,2500);
 assert.equal(review.completeTurn(),null);
 review.cancel();
 review.queue(b,c,3000);
 assert.equal(review.completeTurn().round,1);
});
test("visual review invalidates snapshots on replacement, user speech, clearing and failed send",()=>{
 const review=createCanvasReview();
 const a=applyCanvasPatch(EMPTY_SCENE,{action:"replace",nodes:[node("cat")]});
 const b=applyCanvasPatch(a,{action:"upsert",nodes:[{id:"cat",x:110}]});
 review.queue(EMPTY_SCENE,a,100);
 const stale=review.completeTurn();
 review.queue(a,b,200);
 assert.equal(review.isCurrent(stale),false);
 assert.equal(review.finish(stale,true),false);
 const second=review.completeTurn();
 review.cancel();
 assert.equal(review.isCurrent(second),false);
 review.queue(a,b,300);
 review.queue(b,EMPTY_SCENE,400);
 assert.equal(review.completeTurn(),null);
 review.queue(a,b,500);
 assert.equal(review.finish(review.completeTurn(),false),true);
 review.queue(b,a,600);
 assert.equal(review.completeTurn(),null);
});
test("canvas feedback is scoped to the lab, waits for rendering and speech, and uses the existing image transport",()=>{
 const read=p=>readFileSync("web-spa/src/"+p,"utf8");
 const hook=read("friends/useFriendCanvas.tsx"),view=read("friends/FriendCanvasView.tsx"),conversation=read("friends/FriendLiveConversation.tsx");
 assert.match(hook,/if\(!enabled\)return \{config:base,policy:"",view:null\}/);
 assert.match(hook,/review.current\?\.isCurrent\(job\)/);
 assert.match(hook,/CANVAS SELF-REVIEW/);
 assert.match(view,/canvasReviewKey\(scene\) !== reviewJob.key/);
 assert.match(view,/cloneNode\(true\)/);
 assert.match(view,/canvas.width = 768/);
 assert.match(view,/active && !document.hidden/);
 assert.match(conversation,/canvas.completeTurn\?\.\(\)/);
 assert.match(conversation,/onLocalSpeechStart:canvasEnabled\?/);
 assert.match(conversation,/live.sendPreparedImage/);
 assert.match(conversation,/!live.hasPendingPlayback\(\)/);
});

test("Explore adds a fail-closed admin-only Canvas link without changing public destinations or the fresh access gate",()=>{
 const read=p=>readFileSync("web-spa/src/"+p,"utf8");
 const explore=read("pages/ExploreSectionPage.tsx"),gate=read("friends/FriendCanvasGate.tsx");
 assert.match(explore,/useState\(false\)/);
 assert.match(explore,/fetchAdminDisplayAccess\(\)\.then\(allowed=>\{/);
 assert.match(explore,/if\(!controller.signal.aborted\)setAdminCanvas\(allowed\)/);
 assert.match(explore,/return\(\)=>controller.abort\(\)/);
 assert.match(explore,/\{adminCanvas&&<Link[^>]*to="\/friend\/live\?id=zoe&canvas=1&theater=1"/);
 assert.deepEqual([...explore.matchAll(/\{kind:"([^"]+)",to:"([^"]+)",detail:"([^"]+)"\}/g)].map(m=>m.slice(1)),[["friends","/chat","friend"],["games","/adventure","play"],["fortune","/fortune","fortune"]]);
 assert.match(gate,/checkAdminLiveAccess\(abort.signal\)/);
 assert.match(gate,/access==="allowed"&&geminiKey\(\)/);
 const exploreCss=read("pages/crewExplore.css");
 assert.match(exploreCss,/\.crew-explore-tile\.crew-explore-daily\{grid-column:1\/-1/);
 assert.match(exploreCss,/\.crew-explore-art\{\s*aspect-ratio:16\/10/);
 assert.match(exploreCss,/@media\(max-width:850px\)\{\s*\.crew-explore-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\);/);
 assert.doesNotMatch(exploreCss,/\.crew-explore-tile\[data-kind="friends"\]\{[^}]*grid-column/);
 assert.doesNotMatch(exploreCss,/\.crew-explore-tile\.crew-explore-(?:mirror|canvas)\{[^}]*grid-column/);
 assert.match(explore,/className="crew-explore-tile crew-explore-canvas"[^>]*>[\s\S]*?className="crew-explore-art"[\s\S]*?className="crew-explore-illustration crew-explore-photo"/);
 assert.match(explore,/className="crew-explore-tile crew-explore-mirror"[^>]*>[\s\S]*?className="crew-explore-art"[\s\S]*?className="crew-explore-illustration crew-explore-photo"/);
 assert.ok(explore.indexOf("{adminCanvas&&<Link")<explore.indexOf("{dailyMirror&&<Link"));
});

test("first stroke is a one-time Zoe canvas opening, not a second Live request",()=>{
 const read=p=>readFileSync("web-spa/src/"+p,"utf8");
 const page=read("friends/FriendLiveConversation.tsx"),hook=read("friends/useFriendCanvas.tsx");
 assert.match(page,/canvasFirstStroke:friend.id==="zoe"&&canvas.takeOpening\?\.\(\)/);
 assert.match(hook,/if\(!enabled\)return \{config:base,policy:"",view:null\}/);
 assert.match(hook,/if\(openingTaken.current\)return false;\s*openingTaken.current=true;return true;/);
 assert.doesNotMatch(hook,/openingTaken.current=false/);
 assert.equal((page.match(/\buseLiveSession\(/g)||[]).length,1);
});
test("empty first stroke offers three accessible drafts and keeps diagnostics off the drawing",()=>{
 const read=p=>readFileSync("web-spa/src/"+p,"utf8");
 const view=read("friends/FriendCanvasView.tsx"),css=read("friends/friendCanvas.css"),hook=read("friends/useFriendCanvas.tsx"),page=read("friends/FriendLiveConversation.tsx"),composer=read("live/LiveComposer.tsx");
 assert.match(view,/\{\(scene.nodes.length === 0 \|\| theater && scene.nodes.length === 1\) && <section className="friend-canvas-first-stroke"/);
 for(const label of ["橘貓","森林小屋","星空","Orange cat","Forest cabin","Starry sky"])assert.ok(view.includes("label:'"+label+"'"));
 assert.match(view,/type="button" disabled=\{!canInspire\} onClick=\{\(\)=>setDraftUnavailable\(!onInspiration\(prompt\)\)\}/);
 assert.match(view,/<\/svg>\s*\{\(scene.nodes.length === 0/);
 const diagnostics=view.slice(view.indexOf("<details>"),view.indexOf("</details>"));
 assert.match(diagnostics,/onClick=\{onTest\}/);
 assert.match(diagnostics,/onClick=\{onSequenceTest\}/);
 assert.doesNotMatch(view.slice(0,view.indexOf("<details>")),/onClick=\{on(?:Sequence)?Test\}/);
 assert.match(css,/\.friend-canvas-inspirations button \{[^}]*min-height: 44px; min-width: 44px;/);
 assert.match(css,/\.friend-canvas-inspirations button:focus-visible/);
 assert.match(hook,/canInspire=\{ready&&connection==="ready"\} onInspiration=\{prefill\}/);
 assert.match(page,/composerDock.prefill/);
 const prefill=composer.slice(composer.indexOf(" const prefill="),composer.indexOf(" return {button,buttonRef,open,close,prefill"));
 assert.match(prefill,/draftRef.current\(value\);\s*open\(\);/);
 assert.doesNotMatch(prefill,/sendText|sendImage|\.start\(|enableMicrophone/);
 assert.match(composer,/useImperativeHandle\(draftRef,\(\)=>value=>setDraft/);
 assert.match(composer,/live.sendText\(text,true\)/);
});

test("inspiration draft path is inert until existing composer submission, preserves edits, and declines unavailable input",()=>{
 const composer=readFileSync("web-spa/src/live/LiveComposer.tsx","utf8");
 const prefillSource=composer.match(/const prefill=(\(value:string\)=>\{[\s\S]*?\n \});/);
 const draftSource=composer.match(/useImperativeHandle\(draftRef,\(\)=>(value=>setDraft\(current=>\{[\s\S]*?\n \}\)),\[\]\)/);
 assert.ok(prefillSource&&draftSource);
 const calls={open:0,send:0,mic:0};
 let draft="";
 const setDraft=update=>{draft=update(draft)};
 const callback=new Function("setDraft","return "+draftSource[1])(setDraft);
 const makePrefill=(enabled,ref)=>new Function("enabled","draftRef","open","return "+prefillSource[1].replace("(value:string)","(value)"))(enabled,ref,()=>calls.open++);
 assert.equal(makePrefill(false,{current:callback})("畫一隻橘貓。"),false);
 assert.equal(makePrefill(true,{current:null})("畫一隻橘貓。"),false);
 const prefill=makePrefill(true,{current:callback});
 assert.equal(prefill(" "),false);
 assert.deepEqual(calls,{open:0,send:0,mic:0});
 assert.equal(prefill("畫一隻橘貓。"),true);
 assert.equal(draft,"畫一隻橘貓。");
 draft="我想用暖色";
 assert.equal(prefill("畫一間森林小屋。"),true);
 assert.equal(draft,"我想用暖色\n畫一間森林小屋。");
 assert.equal(prefill("畫一間森林小屋。"),true);
 assert.equal(draft,"我想用暖色\n畫一間森林小屋。");
 assert.deepEqual(calls,{open:3,send:0,mic:0});
});

test("freehand strokes survive recoloring, animation and visual review",()=>{
 const strokes=[{d:"M-22 5Q0 -30 22 5Z",fill:"rose"},{d:"M 0 5 C 0 30 14 25 14 16",color:"blue",width:3}];
 const umbrella={...node("umbrella","drawing"),strokes};
 const schema=CANVAS_TOOLS[0].functionDeclarations[0].parameters.properties;
 for(const frame of [schema,schema.steps.items.properties]){
  assert.deepEqual(frame.nodes.items.properties.strokes.items.required,["d"]);
 }
 const first=applyCanvasPatch(EMPTY_SCENE,{action:"replace",nodes:[umbrella,node("cat")]});
 const [next]=compileCanvasCommand(first,{action:"upsert",nodes:[{id:"umbrella",color:"gold"}],animations:[{id:"umbrella",effect:"move",x:180,y:65}]});
 assert.equal(next.scene.nodes[0].x,180);
 assert.equal(next.scene.nodes[0].color,"gold");
 assert.deepEqual(next.scene.nodes[0].strokes,first.nodes[0].strokes);
 assert.equal(first.nodes[0].strokes[0].d,"M -22 5 Q 0 -30 22 5 Z");
 const edited=applyCanvasPatch(next.scene,{action:"upsert",nodes:[{id:"umbrella",strokes:[{d:"M0 0L5 10"}]}]});
 assert.notEqual(canvasReviewKey(next.scene),canvasReviewKey(edited));
 assert.deepEqual(edited.nodes[1],first.nodes[1]);
 assert.equal(next.scene.nodes[0].strokes.length,2);
});

test("freehand paths reject invalid geometry, markup, unsafe paint and excess data atomically",()=>{
 const draw=(strokes,kind="drawing")=>compileCanvasCommand(EMPTY_SCENE,{action:"replace",nodes:[node("cat"),{...node("part",kind),strokes}]});
 const line={d:"M0 0L1 1"};
 for(const d of ["M0 0","M0 0 Q1 1","M0 0L1 61","M0 0L1 NaN","M0 0L1 1ZL0 0","M0 0L1 1<script/>","M0 0"+"L1 1".repeat(100)]) assert.equal(draw([{d}]),null);
 for(const strokes of [undefined,[],Array(17).fill(line),[{...line,fill:"url(#x)"}],[{...line,color:"red"}],[{...line,width:Infinity}],[{...line,onload:"bad"}]]) assert.equal(draw(strokes),null);
 assert.equal(draw([line],"tree"),null);
});

test("cafe semantic order is deterministic, bounded and editable without coordinates",()=>{
 assert.equal(CAFE_TOOLS[0].functionDeclarations[0].name,CANVAS_TOOL);
 assert.deepEqual(Object.keys(CAFE_TOOLS[0].functionDeclarations[0].parameters.properties),["action","items","mood"]);
 const order=(scene,items)=>compileCafeCommand(scene,{action:"set_order",items})?.[0].scene;
 assert.deepEqual(cafeSummary(CAFE_SCENE),{items:[],mood:"happy"});
 const a=order(CAFE_SCENE,[{item:"latte",quantity:2},{item:"cake",quantity:1}]);
 assert.deepEqual(cafeSummary(a).items,["Latte","Latte","Cake"]);
 assert.equal(a.nodes.find(n=>n.id==="order-latte-1").x,88);
 const b=order(a,[{item:"tea",quantity:1},{item:"cake",quantity:1}]);
 assert.deepEqual(cafeSummary(b).items,["Tea","Cake"]);
 assert.deepEqual(cafeSummary(a).items,["Latte","Latte","Cake"]);
 const reacted=compileCafeCommand(b,{action:"react",mood:"shocked"})[0].scene;
 assert.deepEqual(cafeSummary(reacted),{items:["Tea","Cake"],mood:"shocked"});
 assert.deepEqual(reacted.nodes.slice(1),b.nodes.slice(1));
 assert.deepEqual(cafeSummary(order(reacted,[])).items,[]);
 assert.deepEqual(compileCafeCommand(reacted,{action:"reset"})[0].scene,CAFE_SCENE);
 assert.equal(order(a,[{item:"coffee",quantity:6}]).nodes.length,13);
 for(const items of [[{item:"coffee",quantity:7}],[{item:"tea",quantity:4},{item:"cake",quantity:3}],[{item:"tea",quantity:1.5}],[{item:"tea",quantity:1},{item:"tea",quantity:1}],[{item:"constructor",quantity:1}],[{item:"cake",quantity:1,x:8}]]){
  assert.equal(order(a,items),undefined);
 }
 assert.equal(compileCafeCommand(a,{action:"replace",nodes:[]}),null);
 assert.equal(compileCafeCommand(a,{action:"react",mood:"shocked",items:[]}),null);
});
test("cafe is an isolated admin theater with fixed backdrop and no auto screenshot review",()=>{
 const read=p=>readFileSync("web-spa/src/"+p,"utf8");
 const hook=read("friends/useFriendCanvas.tsx"),view=read("friends/FriendCanvasView.tsx");
 assert.match(hook,/enabled&&new URLSearchParams\(window.location.search\).get\("theater"\)==="1"/);
 assert.match(hook,/theater\?CAFE_TOOLS:CANVAS_TOOLS/);
 assert.match(hook,/theater\?compileCafeCommand/);
 assert.match(hook,/if\(finalFrame&&!theater\)/);
 assert.match(hook,/theater\?CAFE_POLICY:CANVAS_POLICY/);
 assert.match(view,/theater && <CafeBackdrop\/>/);
 assert.match(view,/label:'點杯拿鐵'/);
 assert.match(read("friends/friendCanvas.css"),/\.friend-canvas-theater \.friend-canvas-first-stroke \{ grid-area: 2 \/ 1/);
});
