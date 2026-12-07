const {test}=require("node:test");
const assert=require("node:assert/strict");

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
 assert.match(page,/TeacherAvatar profile=\{getTeacherProfile\("james"\)\}/);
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
