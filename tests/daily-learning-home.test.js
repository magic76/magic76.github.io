const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=p=>fs.readFileSync(p,"utf8");
test("home presents one responsive daily learning center before optional old features",()=>{
 const home=read("web-spa/src/pages/HomePage.tsx"),daily=read("web-spa/src/pages/DailyLearningHome.tsx");
 assert.equal((home.match(/<DailyLearningHome\/>/g)||[]).length,1);
 assert.ok(home.indexOf("<DailyLearningHome/>")<home.indexOf('className="crew-home-more-tools"'));
 assert.match(home,/open=\{Boolean\(readHomeDeepLink\(search\)\.tab\)\}/);
 assert.match(daily,/<TodayLearningCard compact\/>/);
 assert.match(daily,/<LearningPlanEntry withTeacher\/>/);
 for(const path of ["/teacher/scenarios?story=emperor","/teacher/pronunciation","/news"])assert.ok(daily.includes(path));
 assert.match(daily,/english&&/);
 assert.match(daily,/<GuideHub\/>/);
 assert.doesNotMatch(daily,/setInterval|Math.random|streak/);
});
