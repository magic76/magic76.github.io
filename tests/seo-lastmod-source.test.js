const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");

test("SEO source dates remain available for BaZi and numerology sitemap routes",async()=>{
 const {seoLastmod}=await import("../scripts/seo-lastmod.mjs");
 for(const slug of ["fortune/bazi","fortune/bazi/jia-wood","fortune/numerology","fortune/numerology/1"]){
  const lastmod=seoLastmod(slug);
  assert.match(lastmod,/^\d{4}-\d{2}-\d{2}$/,"lastmod date: "+slug);
 }
 assert.equal(seoLastmod("fortune/numerology"),seoLastmod("fortune/numerology/1"));
 assert.throws(()=>seoLastmod("fortune/unknown-seo-topic"),/Missing lastmod source mapping/);
});

 test("confusing-word sitemap uses the shared original lesson data date",async()=>{
 const {seoLastmod}=await import("../scripts/seo-lastmod.mjs");
 assert.match(seoLastmod("teacher/confusing-words"),/^\d{4}-\d{2}-\d{2}$/);
 assert.equal(seoLastmod("teacher/confusing-words"),seoLastmod("teacher/confusing-words/say-tell"));
 });


test("product features landing uses bilingual public SEO and real product routes",async()=>{
 const {PUBLIC_HUB_PAGES,canonicalUrl}=await import("../scripts/seo-publication.mjs");
 const {seoLastmod}=await import("../scripts/seo-lastmod.mjs");
 const {readFileSync}=require("node:fs");
 const pages=PUBLIC_HUB_PAGES.filter(page=>page.path==="/features");
 assert.deepEqual(pages.map(page=>canonicalUrl(page.locale,page.path)),["https://koolo.app/features/","https://koolo.app/en/features/"]);
 assert.match(seoLastmod("features"),/^\d{4}-\d{2}-\d{2}$/);
 const page=readFileSync("web-spa/src/pages/FeaturesLandingPage.tsx","utf8");
 const app=readFileSync("web-spa/src/App.tsx","utf8");
 for(const route of ["/teacher/live","/chat","/lab/ai-talk","/games?mode=voice","/"]){
  assert.ok(page.includes('to={cta("'+route+'")}'),"missing ad CTA: "+route);
 }
 // Removed advertising does not remove the underlying product routes.
 for(const route of ["/teacher/live","/teacher/pronunciation","/learn","/chat","/lab/ai-talk","/games","/fortune","/souls"]){
  assert.ok(app.includes('path="'+route+'"')||app.includes('path="'+route.slice(9)+'"'),"missing destination: "+route);
 }
 for(const route of ["/teacher/pronunciation","/learn","/fortune","/souls"])assert.ok(!page.includes('to={cta("'+route+'")}'),"unrelated ad CTA: "+route);
 assert.ok(page.indexOf('className="koolo-ad-end"')<page.indexOf('className="koolo-ad-band koolo-ad-discovery"'));
 assert.doesNotMatch(page,/function Wave|<Wave|autoPlay|new WebSocket|GUEST_TOKEN_ENDPOINT/);
 assert.match(page,/fetchGuestTrialConfig\(\)/);
 assert.match(page,/resolveGuestVoiceAccess\(config,account,false\)/);
 assert.match(page,/formatVoiceTime\(balance.remaining\)/);
 assert.match(page,/utm_source/);
 assert.match(page,/對話文字示意/);
 assert.match(page,/Example dialogue \(text only\)/);
 assert.ok(app.includes('path="/features"'));
 assert.doesNotMatch(page,/to:"\/story"|to:"\/usage"|to:"\/lab\/(?!ai-talk")|\/explore\/translate|\/research/);
 assert.match(page,/即時語音 AI，/);
 assert.match(page,/import jamesPortrait from "\.\.\/\.\.\/\.\.\/assets\/teacher\/teacher-james\.webp"/);
 assert.equal((page.match(/<img src=\{jamesPortrait\}[^>]*width="384" height="384" alt="" loading="lazy"/g)||[]).length,2);
 assert.doesNotMatch(page,/getTeacherProfile\(|from "\.\.\/teacher\/teacherProfiles"/);
 assert.match(page,/to=\{cta\("\/lab\/ai-talk"\)\}/);
 assert.ok(page.includes('to={cta("/teacher/course/grammar")}'),"grammar CTA must use the existing grammar course");
 assert.match(page,/文法不懂，都能直接開口問老師/,"Chinese copy must explain that the AI tutor teaches grammar");
 assert.match(page,/Ask your tutor about speaking, pronunciation or grammar/,"English copy must explain that the AI tutor teaches grammar");
 assert.match(page,/grammarCta:"瀏覽英文文法教材"/);
 assert.match(page,/grammarCta:"Explore English grammar lessons"/);
 assert.ok(app.includes('path="course/:slug"'),"grammar CTA target must resolve through the existing course route");
 assert.match(page,/width="400" height="400"/,"Hero portrait intrinsic dimensions must be square");
 assert.ok((page.match(/width="240" height="240"/g)||[]).length>=2,"friend and duet portraits must use square intrinsic dimensions");
 assert.ok(pages.every(entry=>!/(翻譯|translation|研究情報|research)/i.test(entry.description)));
});


test("marketing portraits and practice cards remain in normal flow without face or text overlap",()=>{
 const css=require("node:fs").readFileSync("web-spa/src/pages/featuresLanding.css","utf8");
 for(const selector of [".koolo-ad-portrait-name",".koolo-ad-speech",".koolo-ad-hero-caption",".koolo-ad-learning-visual>.koolo-ad-teacher-photo",".koolo-ad-example",".koolo-ad-language-label"]){
  const rules=[...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)].filter(match=>match[1].trim()===selector);
  assert.ok(rules.length>0,"missing "+selector);
  assert.match(rules[0][2],/position:static(?:;|$)/,"normal flow "+selector);
  for(const rule of rules)assert.doesNotMatch(rule[2],/position\s*:\s*(?:absolute|fixed)|(?:^|;)\s*(?:top|left|right|bottom|inset)\s*:/,"no overlapping offsets "+selector);
 }
 assert.match(css,/\.koolo-ad-learning-visual\{[^}]*display:grid/);
 assert.doesNotMatch(css,/\.koolo-ad-learning-visual\{[^}]*(?:overflow:hidden|aspect-ratio:|min-height:)/,"reading content can grow naturally");
 const rule=selector=>[...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)].find(match=>match[1].trim()===selector)?.[2]||"";
 for(const selector of [".koolo-ad-portrait img",".koolo-ad-friend img",".koolo-ad-duet-photo,.koolo-ad-duet img"]){
  const declarations=rule(selector);
  assert.ok(declarations,"missing square portrait rule: "+selector);
  assert.match(declarations,/aspect-ratio:1(?:;|$)/,"square portrait: "+selector);
  assert.match(declarations,/border-radius:24px/,"24px portrait corners: "+selector);
  assert.match(declarations,/object-position:center(?:;|$)/,"centered portrait framing: "+selector);
 }
 assert.doesNotMatch(css,/border-radius:\s*(?:48%\s+48%|85px\s+85px|40%\s+40%)/,"all portrait arches must be removed");
 assert.doesNotMatch(css,/transform:(?:rotate|scale)\(/,"friend portraits must not be skewed or enlarged into clipping");
 assert.match(css,/\.koolo-ad-friend span\{position:static/,"friend names stay outside the face image");
 assert.match(css,/\.koolo-ad-friend-visual\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/,"friend cards align in a stable square grid");
});


test("marketing translations cover every supported locale with complete copy and matching reviewed SEO",async()=>{
 const fs=require("node:fs");
 const read=path=>JSON.parse(fs.readFileSync(path,"utf8"));
 const locales=read("config/ui-locales.json").locales.map(entry=>entry.code);
 const translations=read("web-spa/src/pages/featuresLandingLocales.json");
 const {readInternationalPages}=await import("../scripts/seo-publication.mjs");
 const published=readInternationalPages(process.cwd()).filter(entry=>entry.path==="/features");
 const page=fs.readFileSync("web-spa/src/pages/FeaturesLandingPage.tsx","utf8");
 const baseKeys=[...page.match(/ en:\{(.*)\}\n\};/)[1].matchAll(/(\w+):"/g)].map(match=>match[1]);
 const extra=locales.filter(locale=>locale!=="zh-TW"&&locale!=="en");
 assert.deepEqual(Object.keys(translations).sort(),extra.sort());
 assert.deepEqual(published.map(entry=>entry.locale).sort(),extra.sort());
 for(const locale of extra){
  const copy=translations[locale];
  assert.deepEqual(Object.keys(copy).sort(),[...baseKeys,"title","description"].sort(),locale+" complete marketing copy");
  assert.ok(Object.values(copy).every(value=>typeof value==="string"&&value.trim()),locale+" nonempty copy");
  assert.equal(copy.example,"Could you recommend a local restaurant?");
  assert.ok(copy.introvert&&copy.introvert!=="Designed with introverts in mind",locale+" localized introvert message");
  assert.notEqual(copy.hero2,"Practice speaking English.",locale+" localized headline");
  const entry=published.find(item=>item.locale===locale);
  assert.equal(entry.title,copy.title);
  assert.equal(entry.description,copy.description);
  assert.equal(entry.reviewed,true);
 }
 assert.match(page,/normalizeUiLocale\(i18n.language\)/);
 assert.match(page,/translations\[locale\]/);
 assert.match(page,/lang=\{lang\}/);
});

 test("public feature metadata and visible heading describe multi-AI voice interaction",async()=>{
 const {PUBLIC_HUB_PAGES}=await import("../scripts/seo-publication.mjs");
 const page=require("node:fs").readFileSync("web-spa/src/pages/FeaturesLandingPage.tsx","utf8");
 const zh=PUBLIC_HUB_PAGES.find(entry=>entry.path==="/features"&&entry.locale==="zh-TW");
 const en=PUBLIC_HUB_PAGES.find(entry=>entry.path==="/features"&&entry.locale==="en");
 assert.match(zh.description,/雙 AI 角色語音討論/);
 assert.match(en.description,/two-character AI voice discussion/);
 assert.match(page,/多 AI 即時語音討論/);
 assert.match(page,/Real-time multi-AI voice discussions/);
 });

 test("marketing hero keeps the real-time voice headline and renders the introvert positioning",()=>{
  const page=require("node:fs").readFileSync("web-spa/src/pages/FeaturesLandingPage.tsx","utf8");
  assert.match(page,/hero1:"即時語音 AI，",hero2:"陪你練英文口說。"/);
  assert.match(page,/hero1:"Real-time AI voice.",hero2:"Practice speaking English."/);
  assert.match(page,/introvert:"專為 I 人打造的 AI 語音學習體驗"/);
  assert.match(page,/introvert:"Designed with introverts in mind"/);
  assert.match(page,/<strong className="koolo-ad-introvert">\{x.introvert\}<\/strong>\{x.intro\}/);
 });

test("feature portraits select bounded mobile variants and keep original fallbacks",()=>{
 const page=readFileSync("web-spa/src/pages/FeaturesLandingPage.tsx","utf8");
 const css=readFileSync("web-spa/src/pages/featuresLanding.css","utf8");
 assert.match(page,/import\.meta\.glob\("\.\.\/\.\.\/\.\.\/assets\/friends\/crew_friend_\*-400\.webp"/);
 assert.match(page,/if\(mobile\)return hero\?\(medium\?\?undefined\):\[small,medium\]/);
 assert.match(page,/return \[hero\?null:small,medium,original\]/);
 assert.equal((page.match(/<source media="\(max-width: 760px\)" srcSet=/g)||[]).length,3);
 assert.equal((page.match(/onError=\{portraitFallback\}/g)||[]).length,3);
 assert.match(page,/querySelector\("source"\)\?\.removeAttribute\("srcset"\)/);
 assert.match(page,/img\.removeAttribute\("srcset"\)/);
 assert.match(page,/width="400" height="400" alt="" fetchPriority="high"/);
 assert.match(css,/\.koolo-ad picture\{display:block;min-width:0;width:100%\}/);
});
test("feature quota note keeps copy at the start and reserves a separate balance row",()=>{
 const page=readFileSync("web-spa/src/pages/FeaturesLandingPage.tsx","utf8");
 const css=readFileSync("web-spa/src/pages/featuresLanding.css","utf8");
 const note=page.match(/<p className="koolo-ad-note" id="koolo-ad-trial-note">([\s\S]*?)<\/p>/)?.[1];
 assert.ok(note);
 assert.match(note,/^<span className="koolo-ad-note-copy">\{x.note\}<\/span><span className="koolo-ad-note-balance" aria-hidden=\{!balance\}>/);
 assert.match(note,/<strong>\{x.balance\}：/);
 assert.equal((note.match(/className="koolo-ad-note-time"/g)||[]).length,2);
 assert.match(note,/\{balance\?formatVoiceTime\(balance.remaining\):"00:00"\}/);
 assert.match(note,/\{balance\?formatVoiceTime\(balance.limit\):"00:00"\}/);
 assert.match(note,/<\/strong><\/span>$/);
 assert.equal((note.match(/\{x.note\}/g)||[]).length,1,"note copy remains a single stable text node");
 assert.doesNotMatch(note,/\{balance&&/);
 assert.match(css,/\.koolo-ad-note\{[^}]*display:grid;grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/\.koolo-ad-note-balance\[aria-hidden="true"\]\{visibility:hidden\}/);
 assert.match(css,/\.koolo-ad-note-time\{[^}]*display:inline-block;min-inline-size:5ch;[^}]*white-space:nowrap/);
 assert.match(css,/\.koolo-ad-note strong\{font-variant-numeric:tabular-nums\}/);
});

test("Features offers optional free-key education in every locale without replacing the trial",()=>{
 const page=readFileSync("web-spa/src/pages/FeaturesLandingPage.tsx","utf8");
 const localized=JSON.parse(readFileSync("web-spa/src/pages/featuresLandingLocales.json","utf8"));
 const section=page.slice(page.indexOf('<section className="koolo-ad-band koolo-ad-byok">'),page.indexOf('{/* Evidence slot'));
 assert.ok(section.includes('freeKeyGuideHref(locale)'));
 assert.match(section,/<a className="koolo-ad-button" href=\{cta\(freeKeyGuideHref\(locale\)\)\}>\{x.byokCta\}/);
 // Exercise the real locale normalization and URL helper rather than the retired English fallback.
 const {stripTypeScriptTypes}=require("node:module");
 const vm=require("node:vm");
 const definitions=JSON.parse(readFileSync("config/ui-locales.json","utf8"));
 const catalog=readFileSync("web-spa/src/i18n/localeCatalog.ts","utf8")
  .replace(/^import definitions from [^\n]+\n/,"").replace(/\bexport\s+/g,"");
 const helper=readFileSync("web-spa/src/pages/HomeProductLinks.tsx","utf8").match(/export function freeKeyGuideHref\(language:string\)\{[\s\S]*?\n\}/)?.[0];
 assert.ok(helper);
 const href=vm.runInNewContext(stripTypeScriptTypes(catalog+"\n"+helper.replace(/^export /,"")+"\nfreeKeyGuideHref",{mode:"strip"}),{definitions});
 for(const {code} of definitions.locales){
  const prefix=code==="zh-TW"?"":"/"+code;
  assert.equal(href(code),prefix+"/guides/gemini-key-for-ai-practice/",code);
 }
 // The optional guide never replaces the header, hero or final trial CTA.
 assert.equal((page.match(/to=\{cta\("\/teacher\/live"\)\} aria-describedby="koolo-ad-trial-note">\{x.start\}/g)||[]).length,3);
 assert.doesNotMatch(section,/to=\{cta\("\/teacher\/live"\)\}/);
 assert.match(section,/\{x.byokNote\}/);
 assert.ok(page.indexOf('koolo-ad-band koolo-ad-byok')<page.indexOf('className="koolo-ad-end"'));
 assert.match(page,/符合 Google 免費方案資格時不必綁定信用卡/);
 assert.match(page,/some models or usage may require payment/);
 for(const [locale,copy] of Object.entries(localized))for(const k of ["byok","byokTitle","byokDesc","byokCard","byokNote","byokCta"])assert.ok(copy[k],locale+" "+k);
 assert.match(page,/to=\{cta\("\/teacher\/live"\)\}/);
});
