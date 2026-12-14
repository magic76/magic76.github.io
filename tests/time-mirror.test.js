const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
test("Time Mirror validates age and uses selected calendar year, not today's cycle",async()=>{
 const {mirrorAge,mirrorTarget,mirrorEvidence,mirrorSystem}=await import("../web-spa/src/souls/timeMirror.mjs");
 const today=new Date(2026,11,14);
 assert.equal(mirrorAge("1985-12-20",today),40);
 assert.equal(mirrorAge("2025-02-30",today),null);
 assert.equal(mirrorTarget("1985-12-20",40,today),null);
 assert.deepEqual(mirrorTarget("1985-12-20",18,today),{age:18,year:2003,direction:"past"});
 const target=mirrorTarget("1985-12-20",60,today);
 assert.equal(target.year,2045);assert.equal(target.direction,"future");
 const evidence=mirrorEvidence({fourPillars:"A B C D",currentLuckPillar:{ganZhi:"wrong"},luckPillars:[{startYear:2040,endYear:2049,ganZhi:"correct"}],annualTimeline:[{year:2045,ganZhi:"annual"}],birthDate:"secret"},2045);
 assert.equal(evidence.cycle,"correct");assert.equal(evidence.annual,"annual");
 assert.equal(mirrorEvidence({fourPillars:"A"},1990).cycle,"");
 const system=mirrorSystem(target,evidence,true);assert.match(system,/fictional imagined version/);assert.match(system,/never assert/);assert.doesNotMatch(system,/secret|wrong/);
 assert.match(mirrorSystem(mirrorTarget("1985-12-20",18,today),evidence,false),/never invent childhood memories/);
});
test("Time Mirror shares the existing call gate without persisting private input",()=>{
 const page=read("web-spa/src/souls/TimeMirrorPage.tsx"),call=read("web-spa/src/souls/TimeMirrorCallPage.tsx"),session=read("web-spa/src/souls/timeMirrorSession.ts"),chat=read("web-spa/src/souls/SoulChat.tsx");
 assert.match(page,/CrewFortuneBaZi\.calculate\(birthDate,birthTime,Number\(gender\),new Date\(target\.year,6,1\)\)/);
 assert.match(page,/state:\{timeMirrorId:id\}/);assert.match(page,/remember:false/);
 assert.doesNotMatch(page+session,/localStorage|sessionStorage|indexedDB|CrewFortuneProfile\.save/);
 assert.match(call,/custom ephemeralSystem=\{session.system\}/);assert.match(call,/clearTimeMirror\(id\)/);
 assert.match(chat,/if\(!ephemeralSystem\)void remember/);assert.match(chat,/persistHistory:false/);
 assert.match(read("web-spa/src/pages/ExploreSectionPage.tsx"),/to="\/explore\?mirror=1"/);
 assert.match(read("web-spa/src/friends/FriendLivePage.tsx"),/TimeMirrorCallPage/);
});

test("Inner Mirror uses present calendar year and deterministic Taiwan daily topic",async()=>{
 const {mirrorPresent,mirrorDailyTopic,mirrorTopic,mirrorSelfSystem}=await import("../web-spa/src/souls/timeMirror.mjs");
 const target=mirrorPresent("1985-12-20",new Date(2026,11,14));
 assert.deepEqual(target,{age:40,year:2026,direction:"present"});
 assert.equal(mirrorPresent("2026-02-30"),null);
 const before=new Date("2026-12-14T15:59:00Z"),after=new Date("2026-12-14T16:01:00Z");
 assert.notEqual(mirrorDailyTopic(before).id,mirrorDailyTopic(after).id);
 assert.equal(mirrorTopic("daily",after).id,mirrorDailyTopic(after).id);
 assert.equal(mirrorTopic("unknown"),null);
 const system=mirrorSelfSystem(null,null,false,mirrorDailyTopic(after));
 assert.match(system,/No birth chart was supplied/);assert.match(system,/never as evidence|not symbolic compatibility/);
 assert.ok(system.includes(mirrorDailyTopic(after).zh));
 const chart=mirrorSelfSystem(target,{fourPillars:"A B C D"},true,null);
 assert.match(chart,/current calendar year: 2026/);assert.match(chart,/not a validated personality or decision algorithm/);
 assert.doesNotMatch(chart,/1985-12-20/);
});
test("Self reflection is available without chart, has an explicit daily entry and never starts on render",()=>{
 const page=read("web-spa/src/souls/TimeMirrorPage.tsx"),explore=read("web-spa/src/pages/ExploreSectionPage.tsx");
 assert.match(page,/useState<"self"\|"time">\("self"\)/);
 assert.match(page,/chartRequired=mode==="time"\|\|useChart/);
 assert.match(page,/if\(chartRequired&&target\)/);
 assert.match(page,/mirrorSelfSystem\(useChart\?target:null,evidence,en,activeTopic\)/);
 assert.match(page,/onSubmit=\{start\}/);assert.doesNotMatch(page,/live\.start\(|getUserMedia/);
 assert.match(explore,/to="\/explore\?mirror=1&topic=daily"/);
 assert.match(read("web-spa/src/pages/VoicePortalPage.tsx"),/to="\/explore\?mirror=1&topic=daily"/);
});
