import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const root="web-spa/src/";
test("Friend precall starter shares one target-language intent with the opening and excludes contextual entries",()=>{
 const page=read(root+"friends/FriendLiveConversation.tsx");
 const card=read(root+"friends/FriendPrecallStarter.tsx");
 assert.ok(Buffer.byteLength(page)<=26000);
 assert.match(page,/useFriendPrecallStarter\(friend,language,!geminiKey\(\)&&!\(homePhoto\.file\|\|shortsPost\|\|postUnavailable\|\|intent\|\|dailyTopic\|\|selectedQuote\|\|selectedScene\|\|dailyEntry\|\|canvasEnabled\|\|gameStarter\|\|params.get\("from"\)==="fortune"\)\)/);
 assert.match(page,/!active&&!live.resumePending&&!guestStarted&&\(contentCard\|\|starter.card\)/);
 assert.ok(page.indexOf("starter.card")<page.indexOf("{sceneLabel&&!active"));
 assert.match(page,/lifeOpening:starter.hint\|\|dailyTopic\|\|selectedScene/);
 assert.match(page,/conversationHint:starter.hint\|\|fortuneContinue/);
 assert.match(card,/friendStarterTopics\(friend.id\)/);
 assert.match(card,/targetStarterPhrase\(target.code,intent,friend.name\)/);
 assert.match(card,/JSON.stringify\(phrase\)/);
 assert.match(card,/\+1\)%topics.length/);
 assert.match(card,/aria-live="polite"/);
 assert.match(card,/uiCode!==targetCode/);
 assert.match(card,/onClick=\{onStart\}/);
 assert.doesNotMatch(card,/guestTrial\.homeDesc/);
 const gate=read(root+"live/GuestLiveStarter.tsx");
 assert.match(gate,/phase==="login"&&[\s\S]*?guestTrial\.signInToTry[\s\S]*?guestTrial\.signInAction/);
 assert.match(gate,/guestTrial\.dailyTime/);
 assert.match(card,/friendLive.footnote/);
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
