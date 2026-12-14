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
