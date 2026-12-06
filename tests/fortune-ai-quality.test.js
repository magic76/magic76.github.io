const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");

const root=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
const js=stripTypeScriptTypes(read("web-spa/src/fortune/aiReading.ts"),{mode:"strip"})
 .replace(/^export\s+/gm,"");
const {parseAiReading,auditAiReading}=Function(js+"\nreturn {parseAiReading,auditAiReading};")();

const career="工作方面，官殺代表責任要求，食傷代表表達與成果。把這兩項一起看，比只看職稱更有意義，尤其要留意團隊合作與交付節奏。";
const wealth="財務方面，正財與偏財應分開看，前者偏向日常資源，後者偏向機會與分配。請先盤點現金流與風險習慣，再安排下一個階段的預算。";
const love="感情方面，關係相關的日支資料和互動訊號需要一起觀察，重點不只是適合誰，而是怎麼建立彼此都能接受的界線與溝通方式。";
const self="個人特質方面，日主五行和命局互動可以呈現優勢與盲點的拉扯。當外界有壓力時，先留意自己是更想控制流程還是需要尋求支援。";
const report=(changes={})=>{
 const parts={summary:"這張盤的核心是重視成果與調整步調。",next12:"- 2027 年先整理現有工作\n- 2028 年觀察資源安排\n- 2029 年調整合作策略",
  work:career,wealth,love,self,turning:"目前先依已計算的大運與年度訊號判讀人生階段，下一次切換要以實際命盤資料中的起訖年份為準。",
  ask:"- 哪一年工作主題最強？\n- 如何看我的財務習慣？\n- 關係中的重要課題是什麼？",...changes};
 return Object.entries(parts).map(([key,value])=>"## @"+key+"\n"+value).join("\n\n");
};

test("AI output keeps career and wealth as independent chapters",()=>{
 const p=parseAiReading(report());
 assert.equal(p.work,career);
 assert.equal(p.wealth,wealth);
 assert.notEqual(p.work,p.wealth);
 assert.equal(p.next12.length,3);
 assert.equal(p.ask.length,3);
 assert.equal(auditAiReading(report(),{fourPillars:"甲子"},"bazi").ok,true);
});

test("missing independent wealth chapter cannot silently reuse work",()=>{
 const old=report().replace(/## @wealth\n[\s\S]*?(?=## @love)/,"");
 const p=parseAiReading(old);
 assert.equal(p.wealth,"");
 assert.equal(auditAiReading(old,{fourPillars:"甲子"},"bazi").ok,false);
 assert.ok(auditAiReading(old,{fourPillars:"甲子"},"bazi").issues.some(x=>x.includes("@wealth")));
});

test("quality gate detects identical chapters, missing lines and invented BaZi pillars",()=>{
 assert.ok(auditAiReading(report({wealth:career}),{},"tarot").issues.some(x=>x.includes("重複")));
 assert.ok(auditAiReading(report({ask:"- 一題"}),{},"tarot").issues.some(x=>x.includes("@ask")));
 assert.ok(auditAiReading(report({work:career+" 此外乙亥是我命盤中的重要干支。"}),{fourPillars:"甲子"},"bazi").issues.some(x=>x.includes("乙亥")));
 assert.ok(auditAiReading(report({work:career+" 甲子是我命盤中的重要干支。"}),{fourPillars:"甲子"},"bazi").ok);
});

test("report prompt, UI and generation flow maintain distinct topics and computed evidence",()=>{
 const prompt=read("web-spa/src/fortune/report.ts");
 const overview=read("web-spa/src/fortune/ReadingOverview.tsx");
 const page=read("web-spa/src/fortune/ReadingPage.tsx");
 assert.match(prompt,/## @wealth/);
 assert.match(prompt,/以下 8 個標記段落/);
 assert.match(overview,/const primary:FortuneChapterId\[\]=\["personality","career","wealth","relationships","family","currentCycle","keyYears","advice"\]/);
 assert.match(overview,/const chapters=buildLocalReport\(mode,result,/);
 assert.match(overview,/chapters\.find\(x=>x\.id===id\)/);
 assert.match(overview,/chapter\.evidence\.length>0/);
 assert.match(overview,/chapter\.evidence\.map/);
 assert.doesNotMatch(overview,/parseAiReading|aiText|AiPanel/);
 assert.match(page,/<FortuneReadingOverview mode=\{reading!\.mode\} result=\{reading!\.result\}/);
 assert.doesNotMatch(page,/CrewAI\.call|auditAiReading\(|FortuneFollowUp|void interpret\(/);
 assert.match(page,/<PaidBookEntry/);
 assert.match(page,/nav\("\/fortune\/live\?from=reading&history="/);
});

test("P0 rejects generic chapters when the chart exposes specific identifiers",()=>{
 const facts={birthCardDisplay:"魔術師",personalityCardName:"女祭司",soulCardName:"皇后"};
 const weak=report({work:career+" 你擁有很大的潛力。",wealth:wealth,love,self});
 const result=auditAiReading(weak,facts,"tarot");
 assert.equal(result.ok,false);
 assert.ok(result.issues.some(x=>x.includes("命盤標記")));
 assert.ok(result.issues.some(x=>x.includes("空泛")));
});

test("P0 accepts evidence anchored across multiple chapters",()=>{
 const facts={birthCardDisplay:"魔術師",personalityCardName:"女祭司",soulCardName:"皇后"};
 const grounded=report({work:career+" 魔術師對應的象徵可用來回顧實際工作經驗。",wealth:wealth+" 女祭司提醒先觀察自己的資源選擇。"});
 assert.equal(auditAiReading(grounded,facts,"tarot").ok,true);
});

test("P0 prompt requests chart evidence, signal interactions and observable examples",()=>{
 const prompt=read("web-spa/src/fortune/report.ts");
 assert.match(prompt,/現實可觀察的情境/);
 assert.match(prompt,/如何支持、限制或與其拉扯/);
});
test("free fortune uses no generation or repair budget; paid generation retains its bounded chapter budget",()=>{
 const page=read("web-spa/src/fortune/ReadingPage.tsx");
 const paid=read("server/koolo-paid-book.mjs");
 const core=read("server/koolo-fortune-lab-core.mjs");
 assert.doesNotMatch(page,/CrewAI\.call|AI_REPORT_CONFIG|AI_REPAIR_TIMEOUT_MS|textBudgetMs|retryPrompt|interpret\(item\)/);
 assert.match(page,/CrewFortuneBaZi\.calculate/);
 assert.match(page,/CrewFortuneTarot\.calculate/);
 assert.match(page,/CrewFortuneVedicEnrich\.enrich/);
 assert.match(paid,/generateLabPart\(p\.facts,part,\{key,model:BOOK28_MODEL,timeoutMs:BOOK28_TIMEOUT_MS,fetcher,repairCompletedChapters:p\.chapters\}/);
 assert.match(core,/BOOK28_TIMEOUT_MS=60000/);
 assert.match(core,/const limit=Math\.max\(10,Math\.min\(hydrogenLab\?60000:30000,Number\(timeoutMs\)\|\|\(hydrogenLab\?60000:28000\)\)\)/);
});
