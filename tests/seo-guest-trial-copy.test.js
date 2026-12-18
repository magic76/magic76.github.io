const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const root=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");

test("public Gemini key guide explains limited free usage and links directly to account setup",()=>{
 const guide=read("web-spa/src/guides/catalog.ts").split('"gemini-key-for-ai-practice":{')[1];
 assert.ok(guide,"Gemini guide entry exists");
 assert.match(guide,/免費語音額度（依當下資格）/);
 assert.match(guide,/current free voice allowance when eligible/);
 assert.doesNotMatch(guide,/每日免費文字與語音額度|daily free text and voice allowances/);
 assert.match(guide,/自備 Key 不代表無限免費/);
 assert.match(guide,/does not mean unlimited free voice chat/);
 assert.equal((guide.match(/target:"\/account#settings-gemini"/g)||[]).length,2);
 assert.equal((guide.match(/https:\/\/ai\.google\.dev\/gemini-api\/docs\/pricing/g)||[]).length,2);
 assert.equal((guide.match(/https:\/\/ai\.google\.dev\/gemini-api\/docs\/troubleshooting/g)||[]).length,2);
 assert.match(guide,/401 or 403/);
 assert.match(guide,/429 error/);
 assert.doesNotMatch(guide,/免費試用 [35] 分鐘 AI 語音|(?:three|five) minutes of free AI voice/i,"do not hard-code a service allowance in public copy");
 assert.match(read("web-spa/src/pages/SettingsPage.tsx"),/\/account#settings-gemini/);
});

test("Gemini free-key guide includes the four sanitized WebP screenshots and a localized setup entry",()=>{
 const guide=read("web-spa/src/guides/catalog.ts").split('"gemini-key-for-ai-practice":{')[1].split('"ai-reading-aloud":{')[0];
 for(const name of ["01-create","02-project","03-free-tier","04-copy"]){
  const url="/assets/guides/gemini-key/"+name+".webp";
  assert.equal(guide.split(url).length-1,2,"same screenshot in both guide languages");
  const bytes=fs.readFileSync(path.join(root,url.slice(1)));
  assert.equal(bytes.toString("ascii",0,4),"RIFF");
  assert.equal(bytes.toString("ascii",8,12),"WEBP");
  assert.ok(bytes.length<20_000,"small cropped screenshot");
 }
 assert.match(guide,/不必開通付費或綁定信用卡/);
 assert.match(guide,/without activating paid billing or adding a credit card/);
 assert.match(guide,/Free tier/);
 const page=read("web-spa/src/guides/GuidePage.tsx");
 assert.match(page,/alt=\{section.image.alt\}/);
 assert.match(page,/loading="lazy"/);
 assert.match(page,/https:\/\/ai\.google\.dev\/gemini-api\/terms/);
 assert.match(read("web-spa/src/pages/GeminiConnectionPanel.tsx"),/to="\/guides\/gemini-key-for-ai-practice\/"[^\n]*gemini.guide/);
 for(const {code} of JSON.parse(read("config/ui-locales.json")).locales)assert.ok(JSON.parse(read("web-spa/src/i18n/locales/"+code+"/settings.json")).gemini.guide,code);
});

test("Gemini tutorial visual layout is scoped and has a direct fifth-step setup action",()=>{
 const page=read("web-spa/src/guides/GuidePage.tsx"),css=read("web-spa/src/guides/guides.css");
 assert.match(page,/const isGemini=slug==="gemini-key-for-ai-practice"/);
 assert.match(page,/<article className="crew-guide">/);
 assert.match(page,/isGemini\?"crew-guide-hero crew-guide-hero--gemini":"crew-guide-hero"/);
 assert.match(page,/isGemini\?"crew-guide-layout crew-guide-layout--gemini":"crew-guide-layout"/);
 assert.match(page,/isGemini\|\|index<5/);
 assert.match(page,/isGemini&&index===4&&<Link[^>]*to=\{guide.target\}/);
 assert.match(page,/<figcaption>\{section.image.alt\}<\/figcaption>/);
 assert.match(css,/\.crew-guide-hero--gemini \.crew-guide-actions\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/\.crew-gemini-step-card>figure[^\n]*grid-column:1\/-1/);
});

test("all ten additional Gemini tutorial translations preserve the original five steps, screenshots, help and FAQ",()=>{
 const locales=JSON.parse(read("config/ui-locales.json")).locales.map(item=>item.code).filter(code=>!["zh-TW","en"].includes(code));
 const translations=JSON.parse(read("web-spa/src/guides/geminiGuideLocales.json"));
 assert.deepEqual(Object.keys(translations).sort(),locales.sort());
 for(const [code,value] of Object.entries(translations)){
  assert.ok(value.headline&&value.description&&value.intro,code);
  assert.equal(value.bullets.length,3,code);
  assert.equal(value.sections.length,7,code);
  assert.equal(value.faq.length,6,code);
  assert.ok(value.sections.every(s=>s.heading&&s.paragraphs.every(Boolean)),code);
  assert.ok(value.sections.slice(0,4).every(s=>s.alt),code);
  assert.ok(value.sections[0].paragraphs.join(" ").includes("Create API key"),code);
  assert.ok(value.sections[2].paragraphs.join(" ").includes("Free tier"),code);
  assert.ok(value.sections[2].heading.includes("Free tier")&&value.sections[2].alt.includes("Free tier"),code);
  assert.ok(value.sections[2].paragraphs.join(" ").includes("Set up billing"),code);
  assert.ok(value.sections[6].paragraphs.join(" ").includes("429"),code);
  assert.ok(value.faq[1].answer.includes("18"),code);
  assert.ok(Object.values(value.ui).every(s=>typeof s==="string"&&s.trim()),code);
  assert.equal(Object.keys(value.ui).length,24,code);
 }
 const page=read("web-spa/src/guides/GuidePage.tsx"),copy=read("web-spa/src/guides/geminiGuideCopy.ts");
 assert.match(page,/isGemini&&baseGuide\?localizedGeminiGuide\(baseGuide,i18n.language\)/);
 assert.match(copy,/\.\.\.base,title:headline\+" \| Koolo"/);
 assert.match(copy,/\.\.\.section.image,alt:translated.alt/);
 assert.match(copy,/\.\.\.section.sample,label:sample\[0\],note:sample\[1\]/);
 assert.match(read("web-spa/src/pages/HomeProductLinks.tsx"),/return localePrefix\(locale\)\+guide/);
 assert.match(read("web-spa/src/pages/FeaturesLandingPage.tsx"),/cta\(freeKeyGuideHref\(locale\)\)/);
});

test("Traditional Chinese speaking guide links to the existing member-only English assessment without replacing practice or key setup",()=>{
 const guide=read("web-spa/src/guides/catalog.ts").split('"ai-english-speaking":{')[1].split('  en:{')[0];
 assert.match(guide,/不知道自己的英文程度？先做口說評估/);
 assert.match(guide,/登入 Koolo.*約四分鐘.*而非正式英語檢定/);
 assert.match(guide,/target:"\/learn"/);
 assert.match(guide,/secondaryTarget:"\/guides\/gemini-key-for-ai-practice"/);
 const page=read("web-spa/src/guides/GuidePage.tsx");
 assert.ok(guide.includes('link:{label:"測測我的英文程度",target:"/teacher/live?intent=assessment"}'));
 assert.ok(page.includes('section.link&&<Link className="btn secondary" to={section.link.target} onClick={trackPractice}>{section.link.label}'));
 assert.match(page,/to=\{practiceTarget\}/);
 assert.match(read("web-spa/src/teacher/EnglishAssessmentPage.tsx"),/if\(!account\?\.user\)/);
});
