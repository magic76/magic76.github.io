const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");

test("optional AI generation belongs to the report, not the final product actions",()=>{
 const page=read("web-spa/src/fortune/ReadingPage.tsx");
 const overview=read("web-spa/src/fortune/ReadingOverview.tsx");
 assert.ok(page.indexOf('className="fortune-ai-entry"')<page.indexOf("<FortuneReadingOverview"));
 assert.ok(page.indexOf("<FortuneReadingOverview")<page.indexOf('className="fortune-reading-services"'));
 assert.ok(page.indexOf('className="fortune-reading-services"')<page.indexOf("<PaidBookEntry"));
 assert.doesNotMatch(page,/FortunePriceInterest|fortune-reading-services-title|<summary>\{labels\.details\}/);
 assert.match(page,/reading!\.mode!=="bazi"&&!reading!\.ai&&<section className="fortune-ai-entry"/);
 assert.match(page,/<details className="fortune-reading-extra"><summary>\{labels\.rawChart\}/);
 const finalActions=page.slice(page.indexOf('className="fortune-reading-services"'),page.indexOf('className="fortune-reading-end"'));
 assert.doesNotMatch(finalActions,/fortune-ai-entry-button|FortuneFollowUp|FortunePriceInterest|<h3/);
 assert.equal((finalActions.match(/<PaidBookEntry/g)||[]).length,1);
 assert.match(finalActions,/<AdminBaZiVoiceEntry>/);
 assert.equal(page.split('className="fortune-ai-entry-button"').length-1,1);
 for(const key of ["aiCtaGenerate","aiCtaSetup","aiLoading","aiRetry"])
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
 assert.match(group,/reading!\.mode==="bazi"\?<AdminBaZiVoiceEntry>\{teacherAction\}\{showAiSetup==="voice"&&teacherSetup\}<\/AdminBaZiVoiceEntry>:<div className="fortune-conversation-actions">\{teacherAction\}\{showAiSetup==="voice"&&teacherSetup\}/);
 assert.doesNotMatch(group,/你的專屬命理空間|fortune-product-options|fortune-product-premium|fortune-trial-topics|FortunePriceInterest|fortune-ai-entry-button/);
 assert.match(page,/<FortuneIdentityCard reading=\{reading!\} onContinue=\{goDeep\} compact\/>/);
 assert.ok(page.indexOf("<FortuneIdentityCard")<page.indexOf('id="fortune-deep-exploration"'));
 assert.match(page,/setShowAiSetup\("voice"\)/);assert.match(page,/setShowAiSetup\("reading"\)/);
 assert.match(page,/showAiSetup==="reading"&&teacherSetup/);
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
 assert.match(css,/\.fortune-deep-exploration>\.fortune-ai-entry \.fortune-ai-entry-button\{[^}]*min-height:44px/);
 assert.match(css,/\.fortune-reading-services:empty\{display:none\}/);
 assert.match(css,/\.fortune-reading-services \.fortune-teacher-primary-action\{[^}]*min-height:44px/);
 assert.ok(css.includes(".fortune-reading-chapter-content>p{font-size:16px"));
 assert.ok(css.includes("prefers-reduced-motion:reduce"));
 const locales=["zh-TW","en","ja","es","pt-BR","id","fr","de","ko","vi","th"];
 for(const locale of locales){
  const data=JSON.parse(read("web-spa/src/i18n/locales/"+locale+"/fortune.json"));
  for(const key of ["aiCtaTitle","aiCtaDesc","aiCtaGenerate","aiCtaRead","aiCtaSetup"])assert.ok(data.reading[key]?.trim(),locale+":"+key);
 }
});
