const test=require("node:test");const assert=require("node:assert/strict");const fs=require("node:fs");const read=p=>fs.readFileSync(p,"utf8");test("bazi free tier integrates the complete chart-specific reading and preserves other modes",()=>{const page=read("web-spa/src/fortune/ReadingPage.tsx");const summary=read("web-spa/src/fortune/FortuneBaZiFreeSummary.tsx");assert.doesNotMatch(page,/CrewAI\.call|void interpret\(item\)|FortuneFollowUp/);assert.match(page,/reading!\.mode==="bazi"&&<FortuneBaZiFreeSummary/);assert.match(page,/reading!\.mode!=="bazi"&&<FortuneReadingOverview/);assert.match(page,/reading!\.mode!=="bazi"&&<FortuneSummaryCard/);assert.match(page,/FortuneIdentityCard reading=\{reading!\}/);assert.match(summary,/const currentYear=new Date\(\).getFullYear\(\)/);assert.match(summary,/buildBaziWebsiteReading\(result,currentYear\)/);assert.match(summary,/import\s*\{TraditionalNatalChart\}\s*from\s*"\.\/TraditionalNatalChart"/);assert.match(summary,/<TraditionalNatalChart mode="bazi" facts=\{result\} locale=\{locale\}\/>/);const natal=read("web-spa/src/fortune/TraditionalNatalChart.tsx");assert.match(natal,/import\s*\{traditionalNatalChart\}\s*from\s*"\.\.\/\.\.\/\.\.\/assets\/js\/fortune-book-visuals\.js"/);assert.match(natal,/traditionalNatalChart\(document,mode,facts,locale\)/);assert.match(summary,/fortune-bazi-free-topic/);assert.doesNotMatch(page,/FortunePriceInterest|\/fortune\/premium/);assert.match(summary,/model\.topics\.map/);assert.match(summary,/<BaziReadingTopicContent topic=\{topic\} model=\{model\} locale=\{locale\}/);});

test("free BaZi V2 uses calculated evidence, no paid AI dependency, and expandable mobile topics",()=>{
 const summary=read("web-spa/src/fortune/FortuneBaZiFreeSummary.tsx");
 const css=read("web-spa/src/fortune/fortuneBaZiFree.css");
 const model=read("web-spa/src/fortune/baziWebsiteReading.ts");
 assert.match(summary,/visibleFiveElements/);for(const field of ["careerProfile","wealthProfile","relationshipProfile","luckPillars","dayMasterStrength"])assert.ok(model.includes(field),field);
 assert.doesNotMatch(model,/CrewAI\.call|geminiKey\(|fetch\(/);
 assert.match(summary,/role="meter"/);
 assert.match(summary,/<details className="fortune-bazi-free-topic"/);
 assert.match(summary,/total>0/);
 assert.doesNotMatch(summary,/CrewAI\.call|geminiKey\(/);
 assert.match(css,/@media\(max-width:640px\)/);
});

test("BaZi voice preview is only displayed after the shared admin capability check",()=>{
 const page=read("web-spa/src/fortune/ReadingPage.tsx");
 assert.ok(page.includes('import {fetchAdminDisplayAccess} from "../lib/adminDisplayAccess";'));
 assert.match(page,/function AdminBaZiVoiceEntry[\s\S]*?useState\(false\)[\s\S]*?fetchAdminDisplayAccess\(\)\.then\(allowed=>\{if\(active\)setAuthorized\(allowed\)\}\)[\s\S]*?catch\(\(\)=>\{if\(active\)setAuthorized\(false\)\}\)[\s\S]*?return authorized\?<div className="fortune-conversation-actions">\{children\}<\/div>:null/);
 assert.ok(page.includes('{reading!.mode==="bazi"?<AdminBaZiVoiceEntry>{teacherAction}{showAiSetup==="voice"&&teacherSetup}</AdminBaZiVoiceEntry>:<div className="fortune-conversation-actions">{teacherAction}{showAiSetup==="voice"&&teacherSetup}</div>}'));
 assert.match(page,/nav\("\/fortune\/live\?from=reading&history="\+encodeURIComponent\(reading\.id\)\)/);
 assert.match(page,/teacherSetup=reading&&showAiSetup&&!geminiKey\(\)\?/);
});
