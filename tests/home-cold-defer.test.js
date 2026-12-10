const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const read=path=>readFileSync(path,"utf8");

test("unseeded home Shorts request waits for its preview, but not an explicit share or legacy entry",()=>{
 const home=read("web-spa/src/pages/HomePage.tsx");
 assert.match(home,/readHomeDeepLink\(search\)\.short/);
 assert.match(home,/const shouldLoadShorts=!shortsFeed&&\(shortsNear\|\|sharedShort\|\|renderLegacy\)/);
 assert.match(home,/if\(shortsFeed\|\|shortsNear\|\|sharedShort\|\|renderLegacy\)return/);
 assert.match(home,/if\(!shouldLoadShorts\)return;\s*const controller=new AbortController/);
 assert.match(home,/querySelectorAll\("\.crew-home-shorts"\)/);
 assert.match(home,/rootMargin:"200px 0px"/);
 assert.match(home,/return\(\)=>observer\.disconnect\(\)/);
 assert.match(home,/return\(\)=>controller\.abort\(\)/);
 assert.match(home,/typeof IntersectionObserver==="undefined"\)\{setShortsNear\(true\);return/);
});

test("daily quote and chart initialization start once near the rendered card",()=>{
 const daily=read("web-spa/src/pages/DailyTopicCards.tsx");
 assert.match(daily,/ref=\{sectionRef\}/);
 assert.match(daily,/if\(!active\|\|started\)return;\s*started=true;\s*refresh\(\)/);
 assert.match(daily,/entries\.some\(entry=>entry\.isIntersecting\)/);
 assert.match(daily,/if\(observer&&element\)observer\.observe\(element\);else start\(\)/);
 assert.match(daily,/observer\?\.disconnect\(\);clearTimeout\(timer\)/);
});
