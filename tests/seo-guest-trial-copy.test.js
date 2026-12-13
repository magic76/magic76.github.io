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
