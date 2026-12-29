const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");

const ROOT=path.resolve(__dirname,"..");
const read=(file)=>fs.readFileSync(path.join(ROOT,file),"utf8");
const loadTs=(file,exports)=>{const source=stripTypeScriptTypes(read(file),{mode:"strip"}).replace(/^import.*;\s*$/gm,"").replace(/\bexport\s+(?=(?:const|function)\b)/g,"");const api={};vm.runInNewContext(source+"\nObject.assign(api,{"+exports+"})",{api});return api};
const decode=(text)=>text.replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'");
const routes=[
 {locale:"zh-TW",prefix:"",page:"",key:"home",intent:"Koolo 酷囉｜拍一張"},
 {locale:"zh-TW",prefix:"",page:"teacher/",key:"teacher",intent:"AI 英文老師｜即時語音口說練習"},
 {locale:"en",prefix:"en/",page:"",key:"home",intent:"Koolo | Snap It, Say It in English"},
 {locale:"en",prefix:"en/",page:"teacher/",key:"teacher",intent:"Live AI English Tutor"}
];

test("CTR pilot titles remain aligned across SSG, OG, JSON-LD and SPA route metadata",()=>{
 for(const {locale,prefix,page,key,intent} of routes){
  const html=read(prefix+page+"index.html");
  const common=JSON.parse(read("web-spa/src/i18n/locales/"+locale+"/common.json"));
  const title=common.seo[key];
  assert.ok(title.startsWith(intent),locale+":"+key+" should lead with the chosen brand and search intent");
  assert.equal(decode(html.match(/<title>([^<]+)<\/title>/)[1]),title,locale+":"+key+" title");
  assert.equal(decode(html.match(/<meta property="og:title" content="([^"]+)">/)[1]),title,locale+":"+key+" OG");
  const jsonld=JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
  const pageNode=jsonld["@graph"].find(item=>item["@type"]==="WebPage");
  assert.equal(pageNode.name,title,locale+":"+key+" JSON-LD");
  const desc=html.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(desc.length>=45,locale+":"+key+" useful snippet");
  assert.equal(html.match(/<meta property="og:description" content="([^"]+)">/)[1],desc);
  assert.equal(pageNode.description,decode(desc));
  assert.match(html,/<meta name="robots" content="index,follow">/);
  assert.doesNotMatch(html.split("</head>")[0],/\bGemini\b|\bKey\b/i,locale+":"+key+" no API-key requirement in search snippet");
 }
});

test("English speaking guide leads with conversation practice and keeps life notes as a supporting path",()=>{
 const catalog=read("web-spa/src/guides/catalog.ts");
 const start=catalog.indexOf('"ai-english-speaking":{');
 const end=catalog.indexOf('"ai-conversation-partner":{',start);
 assert.ok(start>=0&&end>start,"AI speaking guide exists as a bounded bilingual entry");
 const guide=catalog.slice(start,end);
 assert.match(guide,/title:"AI 英文口說怎麼練？即時語音對話與糾錯｜Koolo"/);
 assert.match(guide,/description:"[^\"]*即時語音對話[^\"]*自然回覆[^\"]*口說程度評估/);
 assert.match(guide,/headline:"和 AI 英文老師即時語音練口說，先評估程度再選練習"/);
 assert.match(guide,/target:"\/teacher\/live\?intent=assessment"/);
 assert.match(guide,/生活便利貼：把真實情境帶進口說練習/);
 assert.match(guide,/target:"\/teacher\/textbook\?entry=camera-home"/);
 assert.match(guide,/title:"English Conversation Practice with an AI Tutor \| Speaking Exercises \| Koolo"/);
 assert.match(guide,/Practice English conversation with an AI tutor using live voice/);
 assert.match(guide,/Save a moment from daily life and practice it later/);
 assert.match(guide,/live camera textbook study/);
 assert.match(guide,/How are life notes different from camera textbook study and AI speaking practice\?/);
 assert.doesNotMatch(guide,/unlimited free|不限量免費/i);
});

test("CTR pilot does not alter private and preview SPA index policy",()=>{
 assert.match(read("web-spa/index.html"),/name="robots" content="noindex,follow"/);
 assert.match(read("crew-app/index.html"),/name="robots" content="noindex,follow"/);
});

test("English phrasal-verb guide exposes bilingual teaching content and continues into its matching AI lesson",()=>{
 const catalog=loadTs("web-spa/src/guides/catalog.ts","guideSlugs,getGuide");
 const practice=loadTs("web-spa/src/guides/articlePractice.ts","guidePractice,guidePracticeHref");
 const guidePage=read("web-spa/src/guides/GuidePage.tsx");
 const slug="english-phrasal-verbs";
 assert.ok(Array.from(catalog.guideSlugs).includes(slug));
 for(const locale of ["zh","en"]){
  const guide=catalog.getGuide(slug,locale);
  assert.ok(guide,locale+" guide exists");
  assert.ok(guide.title&&guide.description&&guide.headline&&guide.intro);
  assert.equal(guide.sections.length,4);
  assert.equal(guide.sections[0].table.rows.length,4);
  assert.equal(guide.sections[1].sample.text.includes("pick"),true);
  assert.equal(guide.sections[2].sample.text.includes("pick"),true);
  assert.match(guide.faq.map(item=>item.answer).join(" "),/pick up/);
 }
 assert.match(catalog.getGuide(slug,"zh").headline,/英文片語動詞/);
 assert.match(catalog.getGuide(slug,"en").headline,/phrasal verb/i);
 assert.equal(practice.guidePracticeHref(slug),"/teacher/course/picture-english?lesson=pick-up");
 assert.equal(practice.guidePractice(slug).lessonId,"pick-up");
 assert.match(guidePage,/if\(slug!=="english-phrasal-verbs"\)trackUsageEvent\("guide_cta_click",slug\)/);
 const ssg=read("scripts/ssg-renderer.mjs"),publication=read("scripts/prepare-cloudflare.mjs");
 assert.ok(ssg.includes("for(const slug of guideSlugs)"));
 assert.ok(publication.includes("const guideSitemapEntries="));
 assert.ok(publication.includes("guideSitemapEntries"));
 const app=read("web-spa/src/App.tsx"),course=read("web-spa/src/teacher/CoursePage.tsx");
 const lessonPage=read("web-spa/src/teacher/PictureEnglishPage.tsx"),materials=read("web-spa/src/teacher/teacherCallMaterials.ts");
 assert.ok(app.includes('path="course/:slug"'));
 assert.ok(course.includes('slug==="picture-english"'));
 assert.ok(lessonPage.includes('params.get("lesson")'));
 assert.ok(lessonPage.includes("PICTURE_ENGLISH_LESSONS.find(item=>item.id===requested)"));
 assert.ok(lessonPage.includes("state:{pictureEnglishId:lesson.id}"));
 assert.ok(materials.includes("pictureEnglishId"));
 assert.ok(materials.includes("pictureEnglishMaterial(pictureId"));
});
