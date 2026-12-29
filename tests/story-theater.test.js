const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=file=>fs.readFileSync("web-spa/src/teacher/"+file,"utf8");

test("Every story recommends an existing theater episode after its final part",()=>{
 const show=read("PictureEnglishDuckShow.tsx");
 assert.match(show,/lazy\(\(\)=>import\("\.\/StoryTheaterButton"\)/);
 assert.match(show,/finished&&row&&part\+1===partCount&&<Suspense[^>]*>\s*<StoryTheaterButton id=\{row.id\}/);
 const button=read("StoryTheaterButton.tsx");
 assert.match(button,/navigate\("\/teacher\/scenarios\/"\+scene.slug\+"\?mode=show"\)/);
 assert.match(button,/zh\?scene.titleZh:scene.titleEn/);
 const data=[read("pictureStoryData.ts"),read("englishScenarios.ts"),button.split("export default function")[0]]
  .map(source=>stripTypeScriptTypes(source).replace(/^import[^\n]*\n/gm,"").replace(/^export /gm,"")).join("\n");
 const {pictureStories,scenes,englishScenario}=vm.runInNewContext(data+"\n({pictureStories,scenes,englishScenario})");
 assert.equal(pictureStories.length,55);
 assert.deepEqual(Object.keys(scenes).sort(),Array.from(pictureStories,s=>s.id).sort());
 for(const {id} of pictureStories)assert.ok(englishScenario(scenes[id]),id);
 assert.equal(scenes["put-on"],"shopping-clothes");
 assert.equal(scenes["borrow-vs-lend"],"library-renewal");
});
