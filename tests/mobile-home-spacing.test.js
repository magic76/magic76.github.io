const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const read=path=>readFileSync(resolve(__dirname,"..",path),"utf8");

test("home has no quota or daily fortune slot and shortcuts follow the dots",()=>{
 const page=read("web-spa/src/pages/MobileHomePage.tsx");
 const dots=page.indexOf('className="cmh-carousel-dots"');
 assert.doesNotMatch(page,/<DailyTopicCards\b/);
 const apps=page.indexOf('<section className="cmh-apps"');
 assert.ok(dots>=0&&dots<apps);
 assert.doesNotMatch(page,/cmh-allowance-slot|cmh-free-allowance/);
});
