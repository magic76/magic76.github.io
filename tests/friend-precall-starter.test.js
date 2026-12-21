import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const root="web-spa/src/";
test("Friend precall starter offers optional target-language help without scripting the opening and excludes contextual entries",()=>{
 const page=read(root+"friends/FriendLiveConversation.tsx");
 const card=read(root+"friends/FriendPrecallStarter.tsx");
 assert.ok(Buffer.byteLength(page)<=26000);
 assert.match(page,/useFriendPrecallStarter\(friend,language,!geminiKey\(\)&&!\(flirt\|\|homePhoto\.file\|\|shortsPost\|\|postUnavailable\|\|intent\|\|dailyTopic\|\|selectedQuote\|\|selectedScene\|\|dailyEntry\|\|canvasEnabled\|\|gameStarter\|\|params.get\("from"\)==="fortune"\)\)/);
 assert.match(page,/!active&&!live.resumePending&&!guestStarted&&\(contentCard\|\|starter.card\)/);
 assert.ok(page.indexOf("starter.card")<page.indexOf("{sceneLabel&&!active"));
 assert.match(page,/lifeOpening:dailyTopic\|\|selectedScene/);
 assert.match(page,/conversationHint:flirt\|\|fortuneContinue/);
 assert.match(card,/friendStarterTopics\(friend.id\)/);
 assert.match(card,/targetStarterPhrase\(target.code,intent,friend.name\)/);
 assert.doesNotMatch(card,/JSON.stringify\(phrase\)|Quote it verbatim/);
 assert.match(card,/\+1\)%topics.length/);
 assert.match(card,/aria-live="polite"/);
 assert.match(card,/uiCode!==targetCode/);
 assert.match(card,/onClick=\{onStart\}/);
 assert.doesNotMatch(card,/guestTrial\.homeDesc/);
 const gate=read(root+"live/GuestLiveStarter.tsx");
 assert.match(gate,/phase==="login"&&[\s\S]*?guestTrial\.signInToTry[\s\S]*?<TeacherVoiceSignIn/);
 assert.match(read(root+"live/TeacherVoiceSignIn.tsx"),/guestTrial\.signInAction/);
 assert.match(gate,/guestTrial\.dailyTime/);
 assert.doesNotMatch(card,/friendLive\.footnote/);
 assert.equal((page.match(/friendLive\.footnote/g)||[]).length,1,"keep the privacy note in one location on the call page");
 assert.match(page,/\{\.\.\.starter\.gateProps\}/);
 assert.match(card,/autoStart:eligible&&cardStart\?\(\)=>\{setCardStart\(false\);return true\}:undefined/);
 assert.match(card,/onStart=\{\(\)=>setCardStart\(true\)\}/);
 assert.match(card,/onTextFallback:\(\)=>navigate\("\?text=1&id="\+encodeURIComponent\(friend.id\)\)/);
});
test("All registered UI locales provide both precall starter strings",()=>{
 const {locales}=JSON.parse(read("config/ui-locales.json"));
 for(const {code} of locales){
  const {precallStarter}=JSON.parse(read(root+"i18n/locales/"+code+"/friends.json"));
  assert.ok(precallStarter.heading.trim(),code);
  assert.ok(precallStarter.another.trim(),code);
 }
});
