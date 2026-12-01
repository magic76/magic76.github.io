const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const read=path=>readFileSync(path,"utf8");
test("product CSS belongs to its route and SSG links the route closure",()=>{
 const main=read("web-spa/src/main.tsx");
 for(const [file,entry] of [
 ["features/story/styles.css","web-spa/src/story/StoryLayout.tsx"],
 ["features/fortune/styles.css","web-spa/src/fortune/FortuneLayout.tsx"],
 ["features/teacher/textbook/styles.css","web-spa/src/teacher/TextbookPage.tsx"],
 ["guides/guides.css","web-spa/src/guides/GuidePage.tsx"]
 ]){
  assert.ok(!main.includes(file),file+" must not be entry CSS");
  assert.ok(read(entry).includes(file.endsWith("guides.css")?"./guides.css":file),entry);
 }
 const deploy=read("scripts/prepare-cloudflare.mjs");
 for(const route of ["src/story/StoryLayout.tsx","src/fortune/FortuneLayout.tsx","src/guides/GuidePage.tsx","src/teacher/CoursePage.tsx"])assert.ok(deploy.includes(route),route);
});
