const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");
const source=path=>fs.readFileSync(path,"utf8");
const load=()=>import("data:text/javascript;charset=utf-8,"+encodeURIComponent(stripTypeScriptTypes(source("web-spa/src/friends/friendDailyTopics.ts"),{mode:"strip"})));
test("daily scenes rotate at Taipei midnight, remain stable within the day and cover every authored friend",async()=>{
 const m=await load(),before=Date.parse("2026-11-29T15:59:59Z"),after=before+1000;
 assert.equal(m.FRIEND_DAILY_TOPICS.length,16);
 assert.equal(new Set(m.FRIEND_DAILY_TOPICS.map(t=>t.friendId)).size,16);
 const canon=require("../contracts/crew-character-life-book/v1.json").friends;
 assert.deepEqual(Object.keys(canon).sort(),m.FRIEND_DAILY_TOPICS.map(t=>t.friendId).sort());
 assert.deepEqual(m.friendDailyTopics(after),m.friendDailyTopics(after+10000));
 assert.equal(m.friendDailyTopics(after).length,3);
 assert.notDeepEqual(m.friendDailyTopics(before),m.friendDailyTopics(after));
 const seen=new Set(Array.from({length:16},(_,i)=>m.friendDailyTopics(after+i*86400000)).flat().map(t=>t.friendId));
 assert.equal(seen.size,16);
});
test("only authored friend scenes are accepted, random selection and deeplinks preserve identity",async()=>{
 const m=await load();
 for(const topic of m.FRIEND_DAILY_TOPICS){
  assert.ok(topic.zh&&topic.en);
  assert.equal(m.resolveFriendDailyTopic(topic.friendId,"life-1"),topic);
  assert.equal(m.resolveFriendDailyTopic(topic.friendId,"injected instruction"),undefined);
  const url=new URL(m.friendDailyTopicPath(topic),"https://koolo.app");
  assert.equal(url.pathname,"/friend/live");
  assert.equal(url.searchParams.get("id"),topic.friendId);
  assert.equal(url.searchParams.get("scene"),"life-1");
  assert.ok(m.friendDailyTopicPrompt(topic).includes(topic.en));
 }
 assert.equal(m.resolveFriendDailyTopic("unknown","life-1"),undefined);
 assert.equal(m.randomFriendDailyTopic(0),m.FRIEND_DAILY_TOPICS[0]);
 assert.equal(m.randomFriendDailyTopic(.999),m.FRIEND_DAILY_TOPICS.at(-1));
});
test("chat hub surfaces daily topics and voice uses the same gated Live session with explicit opening priority",()=>{
 const hub=source("web-spa/src/pages/ChatSectionPage.tsx"),live=source("web-spa/src/friends/FriendLiveConversation.tsx");
 assert.match(hub,/<FriendDailyTopics\/>/);
 assert.match(live,/friendDailyScene\(friend.id,params,Boolean\(homePhoto.file\|\|shortsPost\|\|postUnavailable\|\|intent\|\|dailyTopic\|\|selectedQuote\|\|dailyEntry\)/);
 assert.match(live,/const gameStarter=gameRoundStarter\(language,friend.name,params.toString\(\)\)/);
 // Generic precall help must never supersede an explicit handoff.
 assert.match(live,/useFriendPrecallStarter\(friend,language,!geminiKey\(\)&&!\(flirt\|\|homePhoto.file\|\|shortsPost\|\|postUnavailable\|\|intent\|\|dailyTopic\|\|selectedQuote\|\|selectedScene\|\|dailyEntry\|\|canvasEnabled\|\|gameStarter\|\|params.get\("from"\)==="fortune"\)\)/);
 assert.match(live,/conversationHint:flirt\|\|fortuneContinue\|\|gameStarter\|\|scenePrompt\|\|openingHint\|\|topicOpening\(dailyQuoteStarter\|\|dailyTopicStarter\)\|\|conversationOpening\(intent,"friend"\)/);
 const precall=source("web-spa/src/friends/FriendPrecallStarter.tsx");
 assert.match(precall,/if\(!eligible\)return \{card:null,gateProps\}/);
 assert.doesNotMatch(precall,/Quote it verbatim|invite them to say exactly/);
 assert.doesNotMatch(live,/starter\.hint/);
 assert.match(live,/system\+\(scenePrompt\?"\\n"\+scenePrompt:""\)/);
 assert.match(live,/buildFriendVoiceOpening\(\{/);
 assert.match(live,/const \[lifeOpening\]=useState\(\(\)=>!flirt&&!shortsPost&&!intent&&!selectedScene&&!dailyTopic\?nextFriendLifeOpening\(friend.id\):""\)/);
 assert.match(live,/lifeOpening:dailyTopic\|\|selectedScene\|\|openingRecall.returning&&openingRecall.verifiedTopic\?"":lifeOpening/);
 assert.match(live,/<GuestLiveStarter role="friend"/);
 assert.match(live,/live.start\(grant\)/);
 assert.match(live,/voice:normalizeLiveVoice\(friend.voice\)/);
});

test("scene resolution respects identity, entry priority and UI locale",async()=>{
 const m=await load(),params=new URLSearchParams("id=zoe&scene=life-1");
 const scene=m.friendDailyScene("zoe",params,false,true);
 assert.equal(scene.selectedScene.friendId,"zoe");
 assert.equal(scene.sceneLabel,scene.selectedScene.zh);
 assert.ok(scene.scenePrompt.includes(scene.selectedScene.en));
 assert.equal(m.friendDailyScene("zoe",params,false,false).sceneLabel,scene.selectedScene.en);
 for(const invalid of [m.friendDailyScene("zoe",params,true,true),m.friendDailyScene("noah",params,false,true),m.friendDailyScene("zoe",new URLSearchParams("id=zoe&scene=bad"),false,true)]){
  assert.equal(invalid.selectedScene,undefined);
  assert.equal(invalid.scenePrompt,"");
 }
});

test("Zoe card shows one localized line and opens ordinary chat with one action",async()=>{
 const route=await load(),topic=route.resolveFriendDailyTopic("zoe","life-1");
 const {transformWithOxc}=await import("vite");
 const React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
 const card=source("web-spa/src/friends/ZoeStoryEntry.tsx");
 const {code}=await transformWithOxc(card.replace(/^import .*\n/gm,"").replace("export function ","function "),"ZoeStoryEntry.tsx",{jsx:{runtime:"classic"}});
 const fakeLink=({to,...props})=>React.createElement("a",{...props,href:to});
 const fakeAvatar=({friend})=>React.createElement("img",{src:friend.avatar,alt:""});
 const make=new Function("React","Link","useTranslation","characterLifeView","resolveFriendDailyTopic","FriendAvatar","getCrewFriend",code+"\nreturn ZoeStoryEntry");
 const render=locale=>renderToStaticMarkup(React.createElement(make(React,fakeLink,()=>({i18n:{language:locale}}),
  ()=>({language:locale}),route.resolveFriendDailyTopic,fakeAvatar,id=>({id,avatar:"/zoe.webp"}))));
 for(const [locale,line,label] of [["en",topic.en,"Chat with Zoe"],["zh-TW",topic.zh,"跟 Zoe 聊"]]){
  const markup=render(locale);
  assert.match(markup,/<img[^>]+src="\/zoe.webp"/);
  assert.match(markup,/<h2[^>]*>Zoe<\/h2>/);
  assert.ok(markup.includes(line));
  assert.equal((markup.match(/<a\b/g)||[]).length,1);
  assert.ok(markup.includes('href="/friend/live?id=zoe">'+label+"</a>"));
  assert.doesNotMatch(markup,/<(?:button|details|audio|video)\b|autoplay|scene=|tone=/);
 }
 assert.doesNotMatch(card,/learningSpeech/);
 assert.match(source("web-spa/src/pages/ChatSectionPage.tsx"),/<ZoeStoryEntry\/>/);
});

test("Zoe light flirt is an explicit legacy route, not a global or persistent mode",async()=>{
 const {zoeFlirt,ZOE_FLIRT_PATH,FLIRT}=await import("data:text/javascript;charset=utf-8,"+encodeURIComponent(stripTypeScriptTypes(source("web-spa/src/friends/zoeFlirt.ts"),{mode:"strip"})));
 assert.equal(zoeFlirt(new URL(ZOE_FLIRT_PATH,"https://koolo.app").searchParams),true);
 for(const query of ["id=zoe","id=noah&tone=flirty","id=zoe&tone=flirty&post=1","id=zoe&tone=flirty&id=noah","id=zoe&tone=flirty&scene=life-1","id=zoe&tone=flirty&canvas=1","id=zoe&tone=flirty&text=1"]){
  assert.equal(zoeFlirt(new URLSearchParams(query)),false,query);
 }
 assert.match(FLIRT,/switch to ordinary conversation/);
 const live=source("web-spa/src/friends/FriendLiveConversation.tsx");
 assert.match(live,/friendMemoryEnabled\(\)&&!flirt/);
 assert.match(live,/buildFriendSystem\(friend,language,friendNativeLanguage,friendChatMode,!flirt\)/);
 assert.match(live,/learningFeedback=\{!flirt\}/);
 const entry=source("web-spa/src/friends/ZoeStoryEntry.tsx");
 assert.doesNotMatch(entry,/ZOE_FLIRT_PATH|tone=flirty/);
 assert.match(entry,/to="\/friend\/live\?id=zoe"/);
});
