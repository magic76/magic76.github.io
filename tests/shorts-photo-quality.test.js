const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const root=path.resolve(__dirname,"..");
const read=relative=>readFileSync(path.join(root,relative),"utf8");
const records=JSON.parse(read("features/teacher/shorts/posts.json")).posts;
async function social(){
 const source=stripTypeScriptTypes(read("web-spa/src/teacher/shortsSocial.ts"),{mode:"strip"});
 return import("data:text/javascript;charset=utf-8,"+encodeURIComponent(source));
}
function dictionary(locale){return JSON.parse(read(`web-spa/src/i18n/locales/${locale}/home.json`)).shorts.photoTopics}
function translator(locale){const topics=dictionary(locale);return key=>{
 const [,topic,variant]=key.split(".");
 const text=topics?.[topic]?.[variant];
 assert.ok(typeof text==="string"&&text.length>0,locale+":"+key);
 return text;
}}
test("Current published Shorts use compact contextual zh-TW questions and safe fallbacks",async()=>{
 const {shortsPhotoQuestions,shortsSelectedQuestion}=await social();
 const translate=translator("zh-TW");
 let specific=0;
 assert.ok(records.length>=100,"audit at least 100 published posts");
 for(const post of records){
  const questions=shortsPhotoQuestions(post,translate);
  if(!questions.length)continue;
  specific++;
  assert.equal(questions.length,2,post.id);
  for(const {label,index} of questions){
   assert.ok([...label].length<=18,post.id+": too long: "+label);
   assert.doesNotMatch(label,/[\u2026…]/,post.id);
   assert.doesNotMatch(label,/[A-Za-z]{5,}/,post.id+": English phrase escaped: "+label);
   assert.doesNotMatch(label,/[「」“”]/,post.id+": caption quote escaped: "+label);
   assert.equal(shortsSelectedQuestion(post,String(index),translate),label,post.id);
  }
 }
 // Conservative coverage is deliberate: an irrelevant first question is worse than
 // falling back to the existing neutral hooks for an ambiguous caption.
 assert.ok(specific>=20,"expected some unambiguous real-photo prompts; got "+specific);
 // Audit records from the *currently published* 100-post feed, not retired archive IDs.
 // Every asserted question is grounded in an explicit activity named in that post.
 const representative={
  "ada-20261121":"做的時候順利嗎？",
  "hugo-20261121":"這次味道怎麼樣？",
  "finn-20261121":"這次練得怎麼樣？",
  "theo-20261121":"怎麼想到這個改法？",
  "max-20261121":"路上最意外的是什麼？",
  "luna-20261121":"怎麼注意到這一幕的？",
  "iris-20261114":"做的時候順利嗎？",
  "ryan-20261116":"這次味道怎麼樣？",
  "yuna-20261115":"做的時候順利嗎？"
 };
 for(const [id,expected] of Object.entries(representative)){
  const post=records.find(post=>post.id===id);
  assert.ok(post,"missing current audited post "+id);
  assert.equal(shortsPhotoQuestions(post,translate)[0]?.label,expected,id);
 }
 // Repair and find are protected by explicit action+object cues even when the
 // current feed has no representative of those categories.
 for(const [topic,caption,expected] of [
  ["repair","Today I fixed my bicycle tyre after finding a hole in it.","你怎麼找到問題的？"],
  ["find","I lost my keys yesterday, then found them behind the shelf.","最後在哪裡找到的？"]
 ]){
  assert.equal(shortsPhotoQuestions({id:"audit-"+topic,caption},translate)[0]?.label,expected,topic);
 }
 // Intentionally ambiguous real posts must keep the neutral fallback.
 for(const id of ["felix-20261121","isla-20261121","oscar-20261121","zoe-20261121"]){
  const post=records.find(post=>post.id===id);
  assert.ok(post,id);
  assert.deepEqual(shortsPhotoQuestions(post,translate),[],id);
 }

});
test("Every locale has identical photo-topic keys, no placeholder interpolation",()=>{
 const locales=["de","en","es","fr","id","ja","ko","pt-BR","th","vi","zh-TW"];
 const baseline=dictionary("en");const topics=Object.keys(baseline).sort();
 assert.deepEqual(topics,["craft","find","food","home","nature","repair","sport","travel"]);
 for(const loc of locales){
  const actual=dictionary(loc);
  assert.deepEqual(Object.keys(actual).sort(),topics,loc);
  for(const key of topics){
   assert.deepEqual(Object.keys(actual[key]).sort(),["first","second"],loc+":"+key);
   for(const phrase of Object.values(actual[key])){
    assert.ok(phrase.trim(),loc+":"+key);
    assert.doesNotMatch(phrase,/\{\{|\}\}/,loc+":"+key);
   }
  }
 }
});
