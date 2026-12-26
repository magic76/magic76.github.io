const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const source=fs.readFileSync("web-spa/src/teacher/speedVocabulary.ts","utf8");
const api=vm.runInNewContext(stripTypeScriptTypes(source.replace(/^import[^\n]*\n/gm,"").replace(/\bexport\s+/g,""),{mode:"strip"})+"\n;({SPEED_SECONDS,startSpeedRound,speedQuestion,scoreSpeedAnswer,speedSecondsLeft})");
const pool=Array.from({length:40},(_,i)=>["word"+i,"meaning"+i,"example","A2","daily",40+i]);
test("speed vocabulary uses a 60 second absolute deadline and four unique choices",()=>{
 assert.equal(api.SPEED_SECONDS,60);
 assert.equal(api.speedSecondsLeft(61000,1000),60);
 assert.equal(api.speedSecondsLeft(61000,61001),0);
 const r=api.startSpeedRound(pool,60,()=>0.5),q=api.speedQuestion(r,pool,()=>0.5);
 assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert.ok(q.options.includes(q.word[1]));
 assert.equal(new Set(r.queue.map(w=>w[0])).size,r.queue.length);
});
test("wrong words return after two other answers and streak resets",()=>{
 let r=api.startSpeedRound(pool,60,()=>0.5);
 const first=r.queue[0];
 r=api.scoreSpeedAnswer(r,"wrong");
 assert.equal(r.answered,1);assert.equal(r.correct,0);assert.equal(r.missed[0][0],first[0]);
 assert.notEqual(r.queue[0][0],first[0]);
 r=api.scoreSpeedAnswer(r,r.queue[0][1]);assert.notEqual(r.queue[0][0],first[0]);
 r=api.scoreSpeedAnswer(r,r.queue[0][1]);assert.equal(r.queue[0][0],first[0]);
 r=api.scoreSpeedAnswer(r,first[1]);assert.equal(r.correct,3);assert.equal(r.bestStreak,3);assert.equal(r.missed.length,1);
 r=api.scoreSpeedAnswer(r,"wrong");assert.equal(r.streak,0);assert.equal(r.bestStreak,3);
});
test("speed route is discoverable from vocabulary and does not require voice",()=>{
 const page=fs.readFileSync("web-spa/src/teacher/VocabularyPage.tsx","utf8");
 const challenge=fs.readFileSync("web-spa/src/teacher/SpeedVocabularyChallenge.tsx","utf8");
 assert.match(page,/mode=speed/);assert.match(page,/params.get\("mode"\)==="speed"/);
 assert.doesNotMatch(challenge,/CrewAI|geminiKey|useLiveSession|getUserMedia/);
 assert.match(challenge,/Date.now\(\)>=deadline.current/);assert.match(challenge,/clearInterval/);
 assert.match(challenge,/if\(correct\)advance\(next\);else setWrong/);
 assert.match(challenge,/setQuestionStep\(step=>step\+1\)/);
 assert.match(challenge,/className="crew-speed-question" key=\{questionStep\}/);
});
