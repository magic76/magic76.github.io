const test=require("node:test");const assert=require("node:assert/strict");const fs=require("node:fs");const read=p=>fs.readFileSync(p,"utf8");
test("inline free reading makes no checkout calls and retires the obsolete price-interest action without deleting historical metrics",()=>{
 const page=read("web-spa/src/fortune/ReadingPage.tsx"),summary=read("web-spa/src/fortune/FortuneBaZiFreeSummary.tsx"),content=read("web-spa/src/fortune/BaziReadingTopicContent.tsx");
 assert.doesNotMatch(page,/FortunePriceInterest|fortune_price_view|fortune_price_interest/);
 assert.match(page,/reading!\.mode==="bazi"&&<FortuneBaZiFreeSummary/);
 assert.match(summary,/model\.topics\.map/);
 assert.match(content,/topic\.sections\.map/);
 assert.doesNotMatch(summary+content,/fetch\(|method:\s*["\x27]POST|checkout|paymentIntent|NT\$\d+|ecpay|stageReady|CrewAI\.call|geminiKey\(/);
 for(const path of ["web-spa/src/analytics/usage.ts","functions/api/usage/event.ts","web-spa/src/analytics/usageDashboardDefinitions.ts","web-spa/src/analytics/usageExport.ts"]){
  assert.match(read(path),/fortune_price_view/);assert.match(read(path),/fortune_price_interest/);
 }
});

test("member purchase routes use the grouped whole-row link",()=>{
 const page=read("web-spa/src/pages/MyAccountGroups.tsx"),css=read("web-spa/src/pages/myAccountGroups.css");
 for(const route of ["/me/orders","/purchase-info"])assert.ok(page.includes('<AccountRow to="'+route+'"'));
 assert.match(page,/<Link className="koolo-account-row" to=\{to\}>/);
 assert.match(css,/koolo-account-row\{[^}]+min-height:56px/);
 assert.match(read("web-spa/src/pages/PurchaseSupportPage.tsx"),/目前尚未開放正式購買/);
});

test("unreleased offers are not promoted and no live purchase is enabled",()=>{
 const support=read("web-spa/src/pages/PurchaseSupportPage.tsx"),component=read("web-spa/src/fortune/FortuneBaZiFreeSummary.tsx");
 assert.doesNotMatch(support.split("type Order=")[0],/NT\$(?:69|99|30)|預定售價/);assert.match(support,/目前尚未開放正式購買/);
 assert.doesNotMatch(component,/NT\$\d+|ecpay|stageReady/);assert.match(read("web-spa/src/fortune/fortuneBaZiFree.css"),/@media\(max-width:640px\)/);
 assert.match(read("migrations/crew-auth/0006_fortune_paid_reports.sql"),/CHECK\(amount_twd=79\)/);
});

test("inline and legacy free readings share the actual chart and all topic sections",()=>{
 const component=read("web-spa/src/fortune/FortuneBaZiFreeSummary.tsx"),page=read("web-spa/src/fortune/ReadingPage.tsx"),model=read("web-spa/src/fortune/baziWebsiteReading.ts"),view=read("web-spa/src/fortune/FortuneBaziWebsiteReading.tsx");
 assert.doesNotMatch(component,/UNLOCK_SAMPLE|虛構命盤/);
 assert.match(page,/<FortuneBaZiFreeSummary result=\{reading!\.result\}/);
 assert.doesNotMatch(component,/navigate\(|premiumHref\(|<FortuneBaziWebsiteReading/);
 assert.match(component,/<BaziReadingTopicContent topic=\{topic\} model=\{model\} locale=\{locale\}/);
 assert.match(view,/<BaziReadingTopicContent topic=\{active\} model=\{model\} locale=\{locale\}/);
 assert.equal((model.match(/\btopic\("/g)||[]).length,8);
 assert.equal((model.match(/\bsection\("/g)||[]).length,24);
 for(const field of ["dayMaster","weightedFiveElements","careerProfile","wealthProfile","relationshipProfile","luckPillars","annualTimeline"])assert.ok(model.includes(field));
 assert.match(model,/length:5/);assert.match(model,/未包含該年的計算資料/);
 assert.match(view,/to=\{url\(t\.id\)\}/);const content=read("web-spa/src/fortune/BaziReadingTopicContent.tsx");assert.match(content,/fortune-website-timeline/);assert.match(content,/years\.map/);assert.match(content,/topic\.sections\.map/);
 assert.doesNotMatch(model+view+component+content,/CrewAI\.call|fetch\(|geminiKey\(/);
});

test("website model varies with actual chart and does not invent missing years",async()=>{
 const {buildBaziWebsiteReading}=await import("../web-spa/src/fortune/baziWebsiteReading.ts");
 const a=buildBaziWebsiteReading({dayMaster:"甲",dayMasterElement:"木",careerProfile:{resourceCount:4,outputCount:1,officerCount:2},wealthProfile:{directWealthCount:3,indirectWealthCount:0},relationshipProfile:{spousePalace:"子"},luckPillars:[{ganZhi:"甲子",startYear:2020,endYear:2029}],annualTimeline:[{year:2027,ganZhi:"丁未",stemTenGod:"食神",luckPillar:"甲子"}]},2026);
 const b=buildBaziWebsiteReading({dayMaster:"壬",dayMasterElement:"水",careerProfile:{resourceCount:0,outputCount:4,officerCount:1},wealthProfile:{directWealthCount:0,indirectWealthCount:3}},2026);
 assert.equal(a.topics.length,8);assert.equal(a.topics.flatMap(x=>x.sections).length,24);
 assert.notEqual(a.topics[0].sections[0].body[0],b.topics[0].sections[0].body[0]);
 assert.match(a.topics[0].sections[0].body[0],/樹幹/);assert.match(b.topics[0].sections[0].body[0],/江海/);
 assert.match(a.topics[1].sections[0].body[0],/學習與方法/);assert.match(b.topics[1].sections[0].body[0],/表達與成果/);
 assert.deepEqual(a.years.map(x=>x.year),[2027,2028,2029,2030,2031]);
 assert.equal(a.years[0].ganZhi,"丁未");assert.equal(a.years[1].available,false);assert.equal(a.years[1].ganZhi,"—");
 assert.equal(a.current.ganZhi,"甲子");assert.equal(b.current,undefined);
});

test("free reading remains chart-scoped while the only library is paid books",()=>{
 const app=read("web-spa/src/App.tsx"),page=read("web-spa/src/fortune/FortunePremiumPage.tsx"),store=read("web-spa/src/fortune/premiumStore.ts"),history=read("web-spa/src/fortune/HistoryPage.tsx"),mine=read("web-spa/src/pages/MeSectionPage.tsx");
 assert.ok(app.includes('<Route path="premium" element={<FortunePremiumPage/>}/>'));
 assert.ok(page.includes('readCurrentFortuneReading(id)'));
 assert.ok(page.includes('reading?.mode==="bazi"'));
 assert.ok(page.includes('reading={reading}'));
 assert.ok(page.includes('<Navigate to="/fortune/reading?mode=bazi" replace/>'));
 assert.ok(history.includes('<Navigate to="/fortune/purchases" replace/>'));
 assert.doesNotMatch(mine+read("web-spa/src/pages/MyAccountGroups.tsx"),/\/fortune\/purchases/);
 assert.match(read("web-spa/src/fortune/FortuneLayout.tsx"),/to="\/fortune\/purchases"/);
 assert.doesNotMatch(store+page,/localStorage|sessionStorage|fetch\(|CrewAI\.call|paymentIntent|geminiKey\(/);
 const reading=read("web-spa/src/fortune/ReadingPage.tsx");
 assert.doesNotMatch(reading,/CrewFortuneProfile\.addHistory|\baddHistory\("fortune"|crew_fortune_live_context/);
 // Only the freshly calculated chart and the explicit voice handoff update
 // the in-memory reading; retired AI generation/follow-up no longer writes it.
 for(const value of ["item","reading","null"])assert.ok(reading.includes("setCurrentFortuneReading("+value+")"));
 assert.match(reading,/readCurrentFortuneReading\(route\.historyId\)/);
 assert.doesNotMatch(reading,/setCurrentFortuneReading\((?:updated|merged)\)|CrewAI\.call|FortuneFollowUp/);
 assert.match(reading,/<PaidBookEntry mode=\{reading!\.mode\} result=\{reading!\.result\}/);
 assert.ok(reading.includes("CrewFortuneProfile.save({...resolved,mode})"));
});
test("only the current free calculation can be opened; previous IDs and reload cannot resurrect it",async()=>{
 const s=await import("../web-spa/src/fortune/premiumStore.ts");
 const a={id:"a",mode:"bazi",result:{dayMaster:"甲"}},b={id:"b",mode:"tarot",result:{}};
 s.setCurrentFortuneReading(null);
 assert.equal(s.readCurrentFortuneReading("a"),null);
 s.setCurrentFortuneReading(a);
 assert.equal(s.readCurrentFortuneReading("a"),a);
 assert.equal(s.readCurrentFortuneReading("b"),null);
 assert.equal(s.readCurrentFortuneReading(null),null);
 assert.equal(s.premiumHref("a","life"),"/fortune/premium?history=a&chapter=life");
 s.setCurrentFortuneReading(b);
 assert.equal(s.readCurrentFortuneReading("a"),null);
 assert.equal(s.readCurrentFortuneReading("b"),b);
 s.setCurrentFortuneReading(null);
 assert.equal(s.readCurrentFortuneReading("b"),null);
});


test("public service pricing is linked from My account instead of shared chrome and has a stable alias",()=>{
 const app=read("web-spa/src/App.tsx"),chrome=read("web-spa/src/components/AppChrome.tsx"),support=read("web-spa/src/pages/PurchaseSupportPage.tsx"),deploy=read("scripts/prepare-cloudflare.mjs");
 assert.match(app,/<Route path="\/pricing" element=\{<Navigate to="\/purchase-info" replace\/>\}/);
 assert.doesNotMatch(chrome,/\/purchase-info/);
 const mine=read("web-spa/src/pages/MyAccountGroups.tsx").split("export function MyAccountGroups")[1];
 assert.match(mine,/<AccountRow to="\/purchase-info"[^\n]+服務與收費/);
 assert.ok(mine.indexOf('to="/purchase-info"')<mine.indexOf("<KooloAdminEntry>"),"pricing must remain available to guests");
 assert.match(app,/<Route path="\/purchase-info" element=\{<AppChrome product="settings"><PurchaseInfoPage\/><\/AppChrome>\}/);
 assert.match(deploy,/"\/pricing \/purchase-info 301"/);
 assert.match(deploy,/"\/en\/pricing \/en\/purchase-info 301"/);
 for(const value of ["服務與收費說明","使用服務","客服聯絡資訊","cs@koolo.app","目前尚未開放正式購買","新台幣","無實體配送","付款異常與退款"])assert.ok(support.includes(value),value);
 const info=support.split("type Order=")[0];
 assert.doesNotMatch(info,/fetch\(|method:\s*["']POST/);
});
