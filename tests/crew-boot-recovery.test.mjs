import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {addBootRecovery} from "../scripts/prepare-cloudflare-boot-recovery.mjs";
const entry='<script type="module" crossorigin src="/assets/build/index-AbCd1234.js"></script>';
const html='<html><head>'+entry+'</head></html>';
const guarded=addBootRecovery(html);
const inline=guarded.match(/<script id="crew-boot-recovery"[^>]*>([\s\S]*?)<\/script>/)[1];
const target={tagName:"SCRIPT",type:"module",src:"https://koolo.app/assets/build/index-AbCd1234.js"};
function fixture({href="https://koolo.app/learn/?lesson=2#part",response=()=>new Response("<html></html>",{headers:{"content-type":"text/html; charset=utf-8"}})}={}){
 const events=new Map(),windowEvents=new Map(),calls=[],navigations=[];
 const location={href,replace:url=>navigations.push(url)};
 const document={addEventListener:(name,fn,capture)=>{assert.equal(capture,true);events.set(name,fn);},removeEventListener:(name,fn,capture)=>{assert.equal(capture,true);if(events.get(name)===fn)events.delete(name);}};
 const window={addEventListener:(name,fn)=>windowEvents.set(name,fn),removeEventListener:(name)=>windowEvents.delete(name)};
 vm.runInNewContext(inline,{URL,Date,AbortController,setTimeout,clearTimeout,document,location,window,fetch:async (url,options)=>{calls.push({url,options});return response();}});
 return {events,windowEvents,calls,navigations,location,emit:(name,eventTarget)=>events.get(name)?.({target:eventTarget})};
}
test("boot guard is before the entry, idempotent and ignores non-SPA documents",()=>{
 assert.ok(guarded.indexOf('id="crew-boot-recovery"')<guarded.indexOf(entry));
 assert.equal(addBootRecovery(guarded),guarded);
 for(const input of ['<html><head></head></html>','<script src="/assets/build/index-123.js"></script>','<script type="module" src="/tv/app/assets/index-123.js"></script>','<script type="module" src="./assets/build/index-123.js"></script>'])assert.equal(addBootRecovery(input),input);
});
test("healthy entry, unrelated error and post-entry failures never reload",async()=>{
 const f=fixture();
 await f.emit("error",{tagName:"IMG",src:target.src});
 await f.emit("error",{...target,src:"https://other.example/assets/build/index-AbCd1234.js"});
 await f.emit("error",{...target,src:"https://koolo.app/api/test.js"});
 assert.equal(f.calls.length,0);
 await f.emit("load",target);
 await f.emit("error",target);
 assert.equal(f.events.size,0);
 assert.equal(f.calls.length,0);
 assert.equal(f.navigations.length,0);
});
test("failed entry preflights then replaces once while preserving route query and hash",async()=>{
 const f=fixture();
 await Promise.all([f.emit("error",target),f.emit("error",target)]);
 assert.equal(f.calls.length,1);assert.equal(f.navigations.length,1);
 const {url,options}=f.calls[0];const next=new URL(url);
 assert.equal(next.pathname,"/learn/");assert.equal(next.searchParams.get("lesson"),"2");assert.equal(next.hash,"#part");assert.equal(next.searchParams.getAll("__crew_reload").length,1);
 assert.equal(options.cache,"no-store");assert.equal(options.credentials,"same-origin");assert.equal(options.redirect,"error");assert.equal(options.headers.Accept,"text/html");
 assert.equal(f.navigations[0],url);
 const retried=fixture({href:url});await retried.emit("error",target);assert.equal(retried.calls.length,0);assert.equal(retried.navigations.length,0);
});
test("503, non-HTML, offline and changed document cannot cause navigation",async()=>{
 for(const response of [()=>new Response("Unavailable",{status:503,headers:{"content-type":"text/html"}}),()=>new Response("{}",{headers:{"content-type":"application/json"}}),()=>{throw Error("offline")}]){
  const f=fixture({response});await f.emit("error",target);assert.equal(f.calls.length,1);assert.equal(f.navigations.length,0);
 }
 let resolve;const f=fixture({response:()=>new Promise(r=>{resolve=r;})});const pending=f.emit("error",target);f.location.href="https://koolo.app/chat/";resolve(new Response("<html></html>",{headers:{"content-type":"text/html"}}));await pending;assert.equal(f.navigations.length,0);
});

function stylesheet(href="https://koolo.app/assets/build/index-AbCd1234.css"){
 return {tagName:"LINK",rel:"stylesheet",href};
}
test("Explore and AI Friends retry a failed stylesheet after JS has loaded",async()=>{
 for(const path of ["/explore/","/en/chat/","/zh-CN/explore"]){
  const f=fixture({href:"https://koolo.app"+path}),css=stylesheet();
  await f.emit("load",target);
  await f.emit("error",css);
  assert.ok(new URL(css.href).searchParams.has("__crew_css_retry"));
  assert.equal(f.calls.length,0);
  f.windowEvents.get("load")();
  assert.equal(f.events.size,0);
 }
});
test("persistent hub stylesheet failure checks fresh HTML only once",async()=>{
 const f=fixture({href:"https://koolo.app/chat/?ref=x#card"}),css=stylesheet();
 await f.emit("load",target);
 await f.emit("error",css);
 await Promise.all([f.emit("error",css),f.emit("error",css)]);
 assert.equal(f.calls.length,1);
 assert.equal(f.navigations.length,1);
 const next=new URL(f.navigations[0]);
 assert.equal(next.pathname,"/chat/");assert.equal(next.searchParams.get("ref"),"x");assert.equal(next.hash,"#card");
 assert.ok(next.searchParams.has("__crew_reload"));
});
test("hub stylesheet recovery ignores live routes, external assets and later client navigation",async()=>{
 const stale=stylesheet();
 for(const path of ["/friend/live","/teacher/live","/learn/","/chat/room"]){
  const f=fixture({href:"https://koolo.app"+path});
  await f.emit("error",stale);
  assert.equal(f.calls.length,0);assert.doesNotMatch(stale.href,/__crew_css_retry/);
 }
 const f=fixture({href:"https://koolo.app/explore/"});
 const other=stylesheet("https://else.example/assets/build/index-AbCd1234.css");
 await f.emit("error",other);assert.doesNotMatch(other.href,/__crew_css_retry/);
 f.location.href="https://koolo.app/friend/live";
 await f.emit("error",stale);assert.doesNotMatch(stale.href,/__crew_css_retry/);
});
