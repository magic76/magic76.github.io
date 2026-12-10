const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");

test("free chart reports never invoke AI and preserve final product actions",()=>{
 const page=read("web-spa/src/fortune/ReadingPage.tsx");
 const overview=read("web-spa/src/fortune/ReadingOverview.tsx");
 assert.doesNotMatch(page,/className="fortune-ai-entry"|CrewAI\.call|FortuneFollowUp|reading\.aiStyle/);
 assert.ok(page.indexOf("<FortuneReadingOverview")<page.indexOf('className="fortune-reading-services"'));
 assert.ok(page.indexOf('className="fortune-reading-services"')<page.indexOf("<PaidBookEntry"));
 assert.doesNotMatch(page,/FortunePriceInterest|fortune-reading-services-title|<summary>\{labels\.details\}/);
 assert.match(page,/<FortuneReadingOverview mode=\{reading!\.mode\}/);
 assert.doesNotMatch(page,/labels\.rawChart|labels\.deep|<Result result=/);
 assert.equal((page.match(/identityDetails=\{<FortuneIdentityCard/g)||[]).length,2);
 const finalActions=page.slice(page.indexOf('className="fortune-reading-services"'),page.indexOf('className="fortune-reading-end"'));
 assert.doesNotMatch(finalActions,/fortune-ai-entry-button|FortuneFollowUp|FortunePriceInterest|<h3/);
 assert.equal((finalActions.match(/<PaidBookEntry/g)||[]).length,1);
 assert.match(finalActions,/<AdminBaZiVoiceEntry>/);
 assert.equal(page.split('className="fortune-ai-entry-button"').length-1,0);
 assert.doesNotMatch(page,/void interpret|aiStatus|openAiReading/);
 assert.ok(page.includes('showAiSetup&&!geminiKey()'));
 assert.ok(overview.includes('id="fortune-reading-report"'));
 assert.ok(overview.includes('useState<FortuneChapterId|null>("personality")'));
});

test("duplicate action clusters and standalone text follow-up are removed while share, voice and raw results remain",()=>{
 const page=read("web-spa/src/fortune/ReadingPage.tsx");
 const overview=read("web-spa/src/fortune/ReadingOverview.tsx");
 const identity=read("web-spa/src/fortune/FortuneIdentityCard.tsx");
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
 assert.ok(page.indexOf("<FortuneBaZiFreeSummary")<page.indexOf("<FortuneIdentityCard"));
 assert.match(page,/<FortuneReadingOverview[^\n]+identityDetails=\{<FortuneIdentityCard/);
 assert.ok(page.indexOf("<FortuneIdentityCard")<page.indexOf('className="fortune-reading-services"'));
 assert.match(page,/setShowAiSetup\("voice"\)/);assert.doesNotMatch(page,/setShowAiSetup\("reading"\)/);
 assert.doesNotMatch(page,/showAiSetup==="reading"/);
 assert.ok(identity.includes('!compact&&<div className="fortune-identity-actions">'));
 assert.doesNotMatch(page,/<Result result=/);
 assert.doesNotMatch(page,/<FortuneFollowUp|reading\.followup\.title/);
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

 test("local reading opens directly at chart details without a decorative report header",()=>{
 const overview=read("web-spa/src/fortune/ReadingOverview.tsx");
 assert.doesNotMatch(overview,/fortune-reading-head|PERSONAL REPORT/);
 assert.match(overview,/id="fortune-reading-report" tabIndex=\{-1\} aria-label=\{t\("reading.reportTitle"\)\}/);
 assert.match(overview,/<LocalChartDetails/);
 assert.match(overview,/fortune-reading-chapters/);
 });

test("each free result has one identity and chart hierarchy, with retained technical details and optional motion",()=>{
 const page=read("web-spa/src/fortune/ReadingPage.tsx"), bazi=read("web-spa/src/fortune/FortuneBaZiFreeSummary.tsx"), overview=read("web-spa/src/fortune/ReadingOverview.tsx"), css=read("web-spa/src/fortune/fortuneBaZiFree.css"), vedic=read("web-spa/src/fortune/result/VedicTabs.tsx");
 assert.doesNotMatch(page,/labels\.rawChart|labels\.deep|<Result result=/);
 for(const view of [bazi,overview]){assert.ok(view.indexOf("{identityEntry}")<view.indexOf("{identityDetails}"));assert.equal((view.match(/\{identityDetails\}/g)||[]).length,1);}
 assert.equal((bazi.match(/<TraditionalNatalChart/g)||[]).length,1);
 for(const field of ["strengthIndex","balancingElements","luckDirection","natalInteractions","annualTimeline","startAge","endAge"])assert.ok(bazi.includes(field),field);
 assert.match(overview,/<YearEvidence mode="tarot"/);assert.ok(overview.includes("v.keywords"));assert.match(overview,/<VedicTabs result=\{r\} ai="" detailsOnly\/>/);
 assert.match(vedic,/!detailsOnly&&<ResultTabs/);assert.match(vedic,/detailsOnly\|\|tab==="details"/);assert.ok(vedic.includes("setSelectedHouse"));
 assert.match(css,/@media\(prefers-reduced-motion:no-preference\)/);assert.match(css,/transform:scaleX\(0\)/);assert.match(css,/::details-content/);
 assert.ok(read("web-spa/src/fortune/FortuneIdentityCard.tsx").includes("{labels.fallback}"));
});
