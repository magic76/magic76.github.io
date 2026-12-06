const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");

test("all Fortune results show one AI action in the shared group after the report, with explicit state flows",()=>{
 const page=read("web-spa/src/fortune/ReadingPage.tsx");
 const overview=read("web-spa/src/fortune/ReadingOverview.tsx");
 assert.ok(page.indexOf("<FortuneReadingOverview")<page.indexOf('className="fortune-reading-services"'));
 assert.ok(page.indexOf('className="fortune-reading-services"')<page.indexOf("<PaidBookEntry"));
 assert.ok(page.indexOf("<PaidBookEntry")<page.indexOf('className="fortune-ai-entry"'));
 assert.ok(page.indexOf('className="fortune-ai-entry"')<page.indexOf("<FortunePriceInterest"));
 assert.equal(page.split('className="fortune-ai-entry-button"').length-1,1);
 for(const key of ["aiCtaGenerate","aiCtaRead","aiCtaSetup","aiLoading","aiRetry"])
  assert.ok(page.includes('t("reading.'+key+'")'),key);
 assert.ok(page.includes('disabled={aiStatus==="loading"}'));
 assert.ok(page.includes('if(reading.ai){goDeep();return}'));
 assert.ok(page.includes('void interpret(reading)'));
 assert.ok(page.includes('showAiSetup&&!geminiKey()'));
 assert.ok(overview.includes('id="fortune-reading-report"'));
 assert.ok(overview.includes('useState<FortuneChapterId|null>("personality")'));
});

test("duplicate action clusters are hidden without losing share, voice, raw results or text follow-up",()=>{
 const page=read("web-spa/src/fortune/ReadingPage.tsx");
 const overview=read("web-spa/src/fortune/ReadingOverview.tsx");
 const identity=read("web-spa/src/fortune/FortuneIdentityCard.tsx");
 const followup=read("web-spa/src/fortune/FortuneFollowUp.tsx");
 assert.ok(!/fortune-collectible-actions|fortune-teacher-invite|fortune-teacher-followup/.test(page));
 assert.equal(page.split('className="fortune-conversation-actions">{teacherAction}').length-1,1);
 assert.equal((page.match(/onClick=\{\(\)=>setShareOpen\(true\)\}/g)||[]).length,1);
 assert.ok(page.includes("fortune-hero-share"));
 assert.ok(page.includes('onContinue={goDeep} compact/>'));
 assert.doesNotMatch(page,/fortune-early-share|fortune-reading-end-actions/);
 const group=page.slice(page.indexOf('className="fortune-reading-services"'),page.indexOf('className="fortune-reading-end"'));
 assert.match(group,/<PaidBookEntry/);
 assert.match(group,/reading!\.mode==="bazi"\?<AdminBaZiVoiceEntry>\{teacherAction\}\{teacherSetup\}<\/AdminBaZiVoiceEntry>:<div className="fortune-conversation-actions">\{teacherAction\}\{teacherSetup\}/);
 assert.match(group,/reading!\.mode==="bazi"&&<FortunePriceInterest/);
 const price=read("web-spa/src/fortune/FortunePriceInterest.tsx");
 assert.doesNotMatch(price,/你的專屬命理空間|fortune-product-options|fortune-product-premium|fortune-trial-topics/);
 assert.match(price,/閱讀我的完整解析（免費）/);
 assert.ok(identity.includes('!compact&&<div className="fortune-identity-actions">'));
 assert.ok(page.includes('<Result result={reading!.result}'));
 assert.ok(page.includes('<FortuneFollowUp reading={reading!}'));
 assert.ok(!followup.includes("parsed.ask.slice(0,3)"));
 assert.ok(!/fortune-reading-focus-grid|fortune-reading-ask/.test(overview));
 assert.ok(overview.includes("fortune-reading-data"));
});

test("AI primary action and 16px mobile prose respect reduced motion and all eleven locales",()=>{
 const css=read("web-spa/src/fortune/result/depth.css");
 assert.ok(css.includes(".fortune-ai-entry-button{"));
 assert.match(css,/\.fortune-reading-services \.fortune-ai-entry-button,\.fortune-reading-services \.fortune-teacher-primary-action\{[^}]*min-height:44px/);
 assert.ok(css.includes(".fortune-reading-chapter-content>p{font-size:16px"));
 assert.ok(css.includes("prefers-reduced-motion:reduce"));
 const locales=["zh-TW","en","ja","es","pt-BR","id","fr","de","ko","vi","th"];
 for(const locale of locales){
  const data=JSON.parse(read("web-spa/src/i18n/locales/"+locale+"/fortune.json"));
  for(const key of ["aiCtaTitle","aiCtaDesc","aiCtaGenerate","aiCtaRead","aiCtaSetup"])assert.ok(data.reading[key]?.trim(),locale+":"+key);
 }
});
