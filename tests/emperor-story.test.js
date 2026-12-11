const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=name=>fs.readFileSync("web-spa/src/"+name,"utf8");
const code=stripTypeScriptTypes(read("teacher/emperorStory.ts"),{mode:"strip"}).replace(/\bexport\s+(?=(?:const|function)\b)/g,"");
function fixture(){
 const api={},data=new Map();
 vm.runInNewContext(code+"\nObject.assign(api,{emperorChapters,normalizeEmperorProgress,readEmperorProgress,saveEmperorProgress,advanceEmperor,markEmperorExchange,emperorConfirmedChoice,finishEmperorExchange,emperorContext,emperorPolicy,emperorBeatPolicy})",{api,localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}});
 return {api,data};
}
test("emperor story only advances after actual learner exchange and explicit valid decree",()=>{
 const {api:a,data}=fixture();let p=a.readEmperorProgress();
 assert.equal(a.advanceEmperor(p,0),p);
 a.markEmperorExchange(p,[{output:"Welcome"}]);assert.equal(a.readEmperorProgress().ready,false);
 a.markEmperorExchange(p,[{input:"你好",output:"Hello"}]);assert.equal(a.readEmperorProgress().ready,false);
 a.markEmperorExchange(p,[{input:"Why?",output:"Because the treasury is empty."}]);
 p=a.readEmperorProgress();assert.equal(p.ready,true);
 assert.equal(a.advanceEmperor(p,2),p);
 const left=a.advanceEmperor(p,0),right=a.advanceEmperor(p,1);
 assert.notEqual(a.emperorContext(left).history,a.emperorContext(right).history);
 assert.equal(left.ready,false);
 a.saveEmperorProgress(left);a.markEmperorExchange(p,[{input:"Why?",output:"Yes"}]);assert.equal(a.readEmperorProgress().ready,false);
 assert.doesNotMatch([...data.values()].join(""),/treasury|Why/);
 for(let i=1;i<3;i++){p=a.readEmperorProgress();a.markEmperorExchange(p,[{input:"Tell me more",output:"Of course"}]);a.saveEmperorProgress(a.advanceEmperor(a.readEmperorProgress(),1))}
 assert.equal(a.emperorContext(a.readEmperorProgress()),null);
 assert.equal(a.normalizeEmperorProgress({choices:[9],ready:true}).choices.length,0);
});
test("emperor entry preserves existing scenarios and reuses teacher Live without saving transcript history",()=>{
 const hub=read("pages/LearnHubExtras.tsx"),adventure=read("pages/AdventurePage.tsx"),page=read("teacher/EnglishScenariosPage.tsx"),live=read("teacher/LivePage.tsx");
 assert.match(adventure,/\/teacher\/scenarios\?story=emperor/);
 assert.match(hub,/to="\/chat"/);
 assert.match(hub,/to="\/teacher\/scenarios"/);
 assert.match(page,/EmperorStoryPage/);
 assert.match(live,/emperor\.policy\(effectiveLevel\)/);
 assert.match(live,/persistHistory:!emperor/);
 assert.match(live,/emperor\?\.panel\(live,endAndReturn\)/);
 assert.match(live,/emperor\.finish\(saved\?\.turns\.length\?saved\.turns:live\.turns\)/);
 assert.match(read("teacher/useEmperorScene.ts"),/api\.markEmperorExchange\(progress,turns\)/);
 assert.match(read("teacher/useEmperorScene.ts"),/api\.finishEmperorExchange\(progress,turns\)/);
 assert.match(read("teacher/EmperorStoryPage.tsx"),/聖旨已執行/);
 assert.match(live,/navigate\(emperor.url\)/);
});

test("a confirmed spoken decree advances directly; questions, stale or incomplete exchanges do not",()=>{
 const {api:a,data}=fixture(),p=a.readEmperorProgress();
 const ack="I will investigate the missing money, Your Majesty.";
 const other="I will use the royal reserves to buy food, Your Majesty.";
 assert.equal(a.emperorConfirmedChoice(p,[{output:ack}]),null);
 assert.equal(a.emperorConfirmedChoice(p,[{input:"Investigate"}]),null);
 assert.equal(a.emperorConfirmedChoice(p,[{input:"調查",output:ack}]),null);
 assert.equal(a.emperorConfirmedChoice(p,[{input:"What are my options?",output:ack+" Or "+other}]),null);
 assert.equal(a.emperorConfirmedChoice(p,[{input:"Investigate",output:ack+" Is that what you want?"}]),null);
 const chosen=[{input:"Find out who took the money.",output:"As you command. "+ack}];
 assert.equal(a.emperorConfirmedChoice(p,chosen),0);
 assert.equal(a.emperorConfirmedChoice(p,[...chosen,{input:"Wait, what happened?",output:"I am not sure."}]),null);
 assert.equal(a.emperorConfirmedChoice(p,[...chosen,{input:"Actually buy food.",output:other.toUpperCase()}]),1);
 assert.equal(a.finishEmperorExchange(p,[{output:ack}]),false);
 assert.equal(a.finishEmperorExchange(p,[{input:"Why?",output:"We need money."}]),true);
 assert.equal(a.readEmperorProgress().ready,true);
 assert.equal(a.readEmperorProgress().choices.length,0);
 assert.equal(a.finishEmperorExchange(p,chosen),true);
 assert.equal(a.readEmperorProgress().choices.join(","),"0");
 assert.equal(a.readEmperorProgress().ready,false);
 assert.match(a.emperorContext(a.readEmperorProgress()).history,/suspicious military payment/);
 assert.equal(a.finishEmperorExchange(p,chosen),false);
 assert.doesNotMatch([...data.values()].join(""),/investigate|Find out/i);
 for(const [choice,reply] of [[1,"I will question the officials privately, Your Majesty."],[0,"I will accept an independent investigation, Your Majesty."]]){
  const current=a.readEmperorProgress();
  assert.equal(a.emperorConfirmedChoice(current,[{input:"Do it.",output:reply}]),choice);
  assert.equal(a.finishEmperorExchange(current,[{input:"Do it.",output:reply}]),true);
 }
 assert.equal(a.emperorContext(a.readEmperorProgress()),null);
});
test("NPC policy requires an actual decree and provides both exact audible commitments",()=>{
 const {api:a}=fixture();
 const policy=a.emperorPolicy(a.emperorContext(a.readEmperorProgress()),"A2");
 assert.match(policy,/obtain an explicit final decision/);
 assert.match(policy,/tentative ideas/);
 assert.match(policy,/I will investigate the missing money, Your Majesty/);
 assert.match(policy,/I will use the royal reserves to buy food, Your Majesty/);
});

test("novel beat asks only one question, accepts one short reply and retains the existing branch contract",()=>{
 const {api:a}=fixture();
 for(let chapter=0;chapter<a.emperorChapters.length;chapter++){
  const p={choices:Array(chapter).fill(0),ready:false};
  const context=a.emperorContext(p),policy=a.emperorBeatPolicy(context,"A1");
  assert.match(policy,/One short English answer from the player is enough/);
  assert.match(policy,/Do not ask for a reason, a repeat, another sentence/);
  assert.match(policy,/matching exact commitment/);
  assert.ok(policy.includes(context.chapter.question));
  assert.equal(context.chapter.intro.zh.split("\n\n").length,3);
 }
});
test("novel stays on its page, mounts the shared voice gate on demand and automatically closes a verified exchange",()=>{
 const page=read("teacher/EmperorStoryPage.tsx"),voice=read("teacher/EmperorVoiceBeat.tsx");
 assert.doesNotMatch(page,/navigate\(|\/teacher\/live\?emperor=/);
 assert.match(page,/lazy\(\(\)=>import\("\.\/EmperorVoiceBeat"\)/);
 assert.match(page,/finishEmperorExchange\(progress,\[turn\]\)/);
 assert.match(page,/setProgress\(current\)/);
 assert.match(voice,/onObservedExchange:turn=>setExchange\(previous=>previous\|\|turn\)/);
 assert.match(voice,/manualSpeaking:true,automaticSpeaking:false/);
 assert.match(voice,/persistHistory:false,teacherReport:false,trackSpeakingLevel:false/);
 assert.match(voice,/GuestLiveStarter role="teacher" allowPaid/);
 assert.match(voice,/if\(!requested\)return/);
 assert.match(voice,/state==="listening"&&!hasPendingPlayback\(\)/);
 assert.match(voice,/await stop\(true\)\}finally\{if\(mounted.current\)onFinish\(turn\)/);
 assert.match(voice,/if\(closing.current\)return/);
 assert.match(voice,/recording\?live.finishReading\(\):live.beginReading\(\)/);
 assert.doesNotMatch(voice,/FriendCallControls|sendText\(|teacherAuxiliary|guestFriendMemory/);
});
