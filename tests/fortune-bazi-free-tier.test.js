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


test("BaZi estimated birth times, validation, result hierarchy and commerce stay in the existing journey",async()=>{
 const {SHICHEN_HOURS,getTimePrecision,setBirthTimePrecision,hasFortuneGender}=await import("../web-spa/src/fortune/types.ts");
 const {fortuneUxCopy,fortuneUxText}=await import("../web-spa/src/fortune/fortuneJourneyI18n.ts");
 const original={birthDate:"1995-06-15",birthTime:"14:30",gender:"0",city:"Taipei",latitude:"",longitude:"",utcOffset:"+08:00",timeZoneId:"Asia/Taipei",aiStyle:"normal"};
 assert.equal(getTimePrecision(original),"exact");
 const unknown=setBirthTimePrecision(original,"unknown");
 assert.deepEqual(unknown,{...original,timePrecision:"unknown",birthTime:"12:00"});
 assert.equal(getTimePrecision(unknown),"unknown");
 assert.equal(setBirthTimePrecision(original,"shichen").birthTime,"");
 assert.deepEqual([...SHICHEN_HOURS],Array.from({length:12},(_,i)=>String(i*2).padStart(2,"0")+":00"));
 assert.deepEqual(setBirthTimePrecision(unknown,"exact"),{...original,timePrecision:"exact",birthTime:""});
 assert.equal(hasFortuneGender(""),false);assert.equal(hasFortuneGender("2"),false);assert.equal(hasFortuneGender("0"),true);assert.equal(hasFortuneGender("1"),true);
 const page=read("web-spa/src/fortune/ReadingPage.tsx"),summary=read("web-spa/src/fortune/FortuneBaZiFreeSummary.tsx"),glossary=read("web-spa/src/fortune/FortuneGlossary.tsx"),paid=read("web-spa/src/fortune/PaidBookEntry.tsx");
 assert.match(page,/birthDate:"",birthTime:"",timePrecision:"exact",gender:""/);
 assert.match(page,/selectedMode==="bazi"&&!hasFortuneGender\(profile.gender\)/);
 assert.match(page,/const error=validate\(\);if\(error\)\{setFormError\(error\);return\}/);
 assert.match(page,/CrewFortuneProfile.save\(\{\.\.\.resolved,mode\}\);completeReading\(resolved,mode\)/);
 assert.match(page,/profile:resolved,result/);
 assert.match(page,/estimatedNotice=\{reading!\.profile\.timePrecision&&reading!\.profile\.timePrecision!=="exact"/);
 assert.match(page,/if\(exact\)choosePrecision\("exact"\)/);
 assert.match(page,/recent&&!actions\.validate\(next,nextMode\)/);
 assert.doesNotMatch(page,/CrewFortuneProfile\.addHistory/);
 const positions=["{identityEntry}",'className="fortune-bazi-toc"','className="fortune-bazi-free-grid"','id="fortune-book-light-slot"','id="fortune-topic-evidence"','className="fortune-bazi-elements"'].map(value=>summary.indexOf(value));
 assert.ok(positions.every((value,index)=>value>=0&&(index===0||value>positions[index-1])));
 assert.match(summary,/id=\{"fortune-topic-"\+topic.id\}/);
 assert.match(summary,/if\(target instanceof HTMLDetailsElement\)target.open=true/);
 assert.match(summary,/<FortuneGlossary mode="bazi" result=\{result\} baziBasics\/>/);
 assert.match(glossary,/\["tenGods","hiddenStems","starCycle","nayin","void","strength"\]\.map/);
 assert.match(paid,/if\(!config\?\.enabled\)return null/);
 assert.match(paid,/createPortal\(<aside className="fortune-paid-book-light"/);
 assert.match(paid,/getElementById\("fortune-reading-services"\)/);
 assert.match(paid,/config.loggedIn\?"bookAction":"bookLogin"/);
 assert.equal((paid.match(/form\.submit\(\)/g)||[]).length,1);
 assert.equal((paid.match(/form\.action="\/api\/fortune\/book-checkout"/g)||[]).length,1);
 for(const locale of ["zh-TW","zh-CN","en"]){
  const copy=fortuneUxCopy(locale);
  assert.equal(fortuneUxText(locale,"startChart"),copy.startChart);
  assert.equal(fortuneUxText(locale,"terms.tenGods.label"),copy.terms.tenGods.label);
  assert.equal(fortuneUxText(locale,"shichen.0"),copy.shichen[0]);
  assert.equal(copy.shichen.length,12);assert.equal(Object.keys(copy.terms).length,6);
  for(const entry of Object.values(copy.terms))assert.ok(entry.label&&entry.description);
  for(const key of ["startChart","openChart","estimated","completeTime","bookLogin","bookValue"])assert.ok(copy[key]);
  assert.match(copy.topics.life,locale==="en"?/Da Yun/:/大[運运]/);
  assert.match(copy.topics.years,locale==="en"?/Liu Nian/:/流年/);
 }
});
