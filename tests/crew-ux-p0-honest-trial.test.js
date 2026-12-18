const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");

test("Home tabs retain one SSR-safe, honest chat CTA and trial gates",()=>{
 const portal=read("web-spa/src/pages/HomePortal.tsx"),home=read("web-spa/src/pages/HomePage.tsx");
 const css=read("web-spa/src/pages/homePortal.css");
 assert.match(portal,/const ZOE="\/friend\/live\?id=zoe"/);
 assert.equal((portal.match(/className="crew-portal-cta"/g)||[]).length,1);
 assert.match(portal,/const hasKey=ready&&Boolean\(geminiKey\(\)\)/);
 assert.match(portal,/const exhausted=ready&&!hasKey&&trial.resolved&&trial.enabled&&trial.remaining===0&&!\(Number\(trial.resumeUntil\)>Date.now\(\)\)/);
 assert.match(portal,/const destination=exhausted\?"\/account#settings-gemini":shortsDestination\|\|/);
 assert.match(portal,/world\.freeAllowance\.voiceExhausted/);
 assert.match(portal,/t\("world\.chatStableWith",\{name:friendName\}\)/);
 assert.match(portal,/to=\{target\}/);
 const rail=read("web-spa/src/pages/HomeModeRail.tsx");
 for(const target of ["/teacher/live?lesson=daily_u1_l1","/fortune/reading?mode=tarot","/games/1a2b"])assert.ok(rail.includes('to:"'+target+'"'));
 assert.doesNotMatch(portal,/setTeacherProfile|teacherStore|crew-portal-picks|crew-portal-game-link/);
 assert.match(portal,/<PortalParticleField mode=\{mode\}/);
 assert.doesNotMatch(portal,/crew-portal-trial-chip|guest_trial_start_click|crew-portal-motion/);
 assert.match(rail,/role="tablist"/);
 assert.match(portal,/ready&&!hasKey/);
 assert.match(portal,/className="crew-portal-remaining" role="status"/);
 assert.doesNotMatch(css,/crew-portal-trial-chip|crew-portal-motion/);
 assert.match(css,/\.crew-portal-remaining\{font-size:12px/);
 assert.match(portal,/requestIdleCallback/);assert.match(portal,/IntersectionObserver/);
 assert.match(portal,/visibilitychange/);assert.match(portal,/saveData/);
 assert.match(home,/ready&&!configured&&trial\.resolved&&\(!trial\.enabled\|\|trial\.remaining===0\)&&\(!trial\.enabled\|\|!\(Number\(trial\.resumeUntil\)>Date\.now\(\)\)\)/);
 const gate=home.match(/\{(ready&&!configured&&trial\.resolved[^?]+)\?<section className="crew-home-start"/)?.[1];
 assert.ok(gate,"evaluate the actual rendered setup gate");
 const vm=require("node:vm");
 for(const ready of [false,true])for(const configured of [false,true])for(const resolved of [false,true])for(const enabled of [false,true])for(const remaining of [null,0,1])for(const resumeUntil of [undefined,0,1000,2000]){
  const expected=ready&&!configured&&resolved&&(!enabled||(remaining===0&&!(Number(resumeUntil)>1000)));
  assert.equal(vm.runInNewContext(gate,{ready,configured,trial:{resolved,enabled,remaining,resumeUntil},Date:{now:()=>1000}}),expected,"setup must respect active resumable grants and hydration");
 }
 assert.doesNotMatch(home,/guest_trial_start_click|setup\.pricing|crew-home-start-trial/);
 assert.match(home,/to="\/fortune"/);
});

test("Account prioritizes and scrolls to Gemini only for a deep link",()=>{
 const account=read("web-spa/src/pages/AccountPage.tsx");
 assert.match(account,/location.hash==="#settings-gemini"\|\|query.has\("returnTo"\)/);
 // The deep link now mounts only Key management, while the normal account route
 // mounts only sign-in. Both explicit hash and quota recovery keep the scroll target.
 assert.match(account,/\{geminiFirst\?aiPanel:signInPanel\}/);
 assert.match(account,/const aiPanel=<div className="crew-account-ai"><GeminiConnectionPanel section="key"\/><\/div>/);
 assert.match(account,/useEffect\(\(\)=>\{\s*if\(!geminiFirst\)return;\s*const frame=requestAnimationFrame/);
 assert.match(account,/return\(\)=>cancelAnimationFrame\(frame\)/);
 assert.match(account,/if\(geminiFirst\)return;\s*const controller=new AbortController\(\);\s*void fetchAccountSession\(\)/);
 const panel=read("web-spa/src/pages/GeminiConnectionPanel.tsx");
 assert.match(panel,/section!=="voice"&&\(!showSetup&&configured\?/);
 assert.equal((panel.match(/<section id="settings-gemini"/g)||[]).length,2,"both configured and setup branches expose the scroll anchor");
 assert.match(account,/requestAnimationFrame\(\(\)=>document.getElementById\("settings-gemini"\)\?\.scrollIntoView\(\{block:"start",behavior:"auto"\}\)\)/);
 assert.match(account,/\[geminiFirst,location.hash\]/);
 assert.equal((account.match(/<GeminiConnectionPanel section="key"\/>/g)||[]).length,1);
});

test("Exhausted Live entry hides the offer and uses no retry for consumed grants",()=>{
 const starter=read("web-spa/src/live/GuestLiveStarter.tsx");
 const render=starter.slice(starter.indexOf('return <div className="notice guest-live-entry"'));
 assert.match(starter,/resolveGuestVoiceAccess\(config,account,true\)/);
 assert.ok(starter.indexOf('access.phase==="exhausted"')<starter.indexOf('setSiteKey(requiresGuestVoiceVerification(config,access.member)?config.siteKey:"")'));
 assert.match(starter,/data.code==="ALREADY_USED"\)\{if\(paidSeconds>0\)\{setChallenge\(""\);invalidateGuestTrialConfig\(\);setPhase\("checking"\);setQuotaRefresh\(count=>count\+1\)\}else setPhase\("exhausted"\)\}/);
 assert.match(starter,/data.code==="DAILY_LIMIT"\)setPhase\("full"\)/);
 assert.doesNotMatch(starter,/data.code==="ALREADY_USED"\|\|data.code==="DAILY_LIMIT"/);
 assert.match(starter,/!Number\.isInteger\(data\.seconds\)\|\|data\.seconds<1\|\|data\.seconds>300/);
 assert.match(render,/phase!=="exhausted"&&phase!=="full"&&<>/);
 const notice=read("web-spa/src/live/GuestVoiceLimitNotice.tsx");
 assert.match(render,/\(phase==="exhausted"\|\|phase==="full"\)&&<>\s*<GuestVoiceLimitNotice/);
 assert.match(notice,/phase==="full"\?<p role="status">\{t\("guestTrial.limit"\)\}<\/p>/);
 assert.match(notice,/guestTrial.usedUpTitle/);
 assert.deepEqual([...notice.matchAll(/\bto="([^"]+)"/g)].map(m=>m[1]),["/account","/me/voice-credits","/games?mode=friend","/teacher/vocabulary","/fortune"]);
 assert.match(render,/phase==="error"&&<button/);
 assert.doesNotMatch(render,/textFallback|onTextGrant|friendLive.useText/);
 const retry=render.match(/\(phase==="unavailable"\|\|\(phase==="ready"&&verificationFailed&&!challenge\)\)&&<button className="btn secondary" type="button" onClick=\{\(\)=>\{([\s\S]*?)\}\}>\{t\("guestTrial.retry"\)\}/);
 assert.ok(retry,"only unavailable or failed verification offers retry");
 assert.match(retry[1],/if\(phase==="ready"\)\{setChallenge\(""\);setVerificationFailed\(false\);setVerificationAttempt\(count=>count\+1\);return\}/);
 assert.match(retry[1],/invalidateGuestTrialConfig\(\);setChallenge\(""\);setVerificationFailed\(false\);setPhase\("checking"\);setQuotaRefresh\(count=>count\+1\)/);
 assert.ok(retry[1].indexOf("return}")<retry[1].indexOf("invalidateGuestTrialConfig()"),"verification-only retry must not refetch quota config");
 assert.doesNotMatch(render,/phase==="exhausted"&&<button/);
 assert.equal((render.match(/t\("guestTrial.continueKey"\)/g)||[]).length,0,"exhausted grants never re-offer a key-required voice session");
 assert.match(notice,/phase==="exhausted"&&dailyQuota&&!member&&<Link className="btn" to="\/account"/);
 assert.match(starter.slice(starter.indexOf('async function begin()')),/getUserMedia\(\{audio:true\}\)/);
 assert.match(starter.slice(starter.indexOf('callback:token=>'),starter.indexOf('async function begin()')),/void ensureLive\(\)\.catch/);
 const quota=read("web-spa/src/lib/useGuestTrialQuota.ts");
 assert.match(quota,/resolved:boolean/);
 assert.match(quota,/resolveGuestVoiceAccess\(config,account,true\)/);
 assert.match(quota,/access.member&&config.dailyQuota&&account\?\.textTrial\?\.limit===50/);
 assert.match(quota,/remaining:access.remaining,limit:access.limit/);
});

test("Finish is honest across expired, early-ended and interrupted states",()=>{
 const finish=read("web-spa/src/live/GuestTrialExperience.tsx");
 assert.match(finish,/useLocation\(\)/);
 assert.match(finish,/new URLSearchParams\(location.search\).get\("id"\)/);
 assert.match(finish,/failed\?t\("guestTrial.interrupted"\):expired\?t\("guestTrial.completeTitle",\{name:displayName\}\):t\("guestTrial.ended"\)/);
 assert.deepEqual([...finish.matchAll(/\bto="([^"]+)"/g)].map(m=>m[1]),["/me/voice-credits","/games?mode=friend","/teacher/vocabulary","/fortune"]);
 assert.doesNotMatch(finish,/#settings-gemini/);
 const zh=JSON.parse(read("web-spa/src/i18n/locales/zh-TW/common.json"));
 assert.match(zh.guestTrial.completeBody,/不用通話/);
 assert.match(zh.guestTrial.completeBody,/免費/);
 assert.doesNotMatch(zh.guestTrial.interruptedBody,/讀故事|1A2B/);
 assert.doesNotMatch(zh.guestTrial.completeBody,/恢復試用|每天重置/);
});

test("Post-call return uses real learner inputs and preserves the paid, failed and other callers",()=>{
 const finish=read("web-spa/src/live/GuestTrialExperience.tsx");
 const {stripTypeScriptTypes}=require("node:module");
 const helper=finish.slice(finish.indexOf("type RecapTurn="),finish.indexOf("/** Keep the recap"));
 const select=new Function(stripTypeScriptTypes(helper)+";return recapSentence")();
 assert.equal(select([]),"");
 assert.equal(select([{output:"I'm the teacher"},{input:"  ",output:"AI"}]),"");
 assert.equal(select([{input:"Hello!",output:"Hello"},{input:"unfinished"}]),"Hello!");
 assert.equal(select([{input:"First.",output:"AI"},{input:"  Last   reply  ",output:"AI"}]),"Last reply");
 assert.equal(select([{input:"Good morning"}]),"Good morning");
 assert.equal(select([{input:"!!!",output:"AI"}]),"");
 assert.equal(select([{input:"你".repeat(200),output:"AI"}]),"你".repeat(96)+"…");
 assert.match(finish,/const returnCard=!failed&&turns!==undefined/);
 assert.match(finish,/voiceExchange\(turns\)\?completeGiftCall/);
 assert.match(finish,/GiftCollectionJourney initialState=/);
 assert.match(finish,/const sentence=returnCard\?recapSentence\(turns\):""/);
 assert.match(finish,/\{returnCard&&<>\s*\{sentence&&<div className="guest-trial-recap">/);
 assert.match(finish,/<q dir="auto">\{sentence\}<\/q>/);
 assert.match(finish,/publicShareUrl\(isFriend\?"friend":"teacher",locale\)/);
 assert.match(finish,/const text=sentence\+"\\n"\+labels.invite/);
 assert.match(finish,/nativeShare\(\{text,url\}\)/);
 assert.match(finish,/if\(result==="unsupported"\)\{[\s\S]*?copyShareLink\(text\+"\\n"\+url\)/);
 assert.match(finish,/to=\{isFriend\?"\/":"\/teacher"\}/);
 assert.match(finish,/\{metered&&onRetry&&<button/);
 assert.match(finish,/if\(failed&&onRetry\)return[\s\S]*?voice:controls.reconnect/);
 assert.doesNotMatch(finish,/localStorage|sessionStorage|fetch\(|trackUsageEvent/);
 for(const path of ["friends/FriendLiveConversation","teacher/LivePage"]){
  const page=read("web-spa/src/"+path+".tsx");
  assert.match(page,/usePostCallReturn\(live,/);
  assert.match(page,/finishPostCall\(preserve\)/);
  assert.match(page,/<GuestTrialFinish [^\n]*turns=\{live\.captionTurns\} durationMs=\{live\.durationMs\} lang=\{(?:s\.targetLanguage|language)\}/);
 }
 assert.match(finish,/returnCard\?"guest-trial-free-link":"btn"/);
 for(const lang of ["zh-TW","zh-CN","en","de","es","fr","id","ja","ko","pt-BR","th","vi"]){
  const {guestTrial}=JSON.parse(read(`web-spa/src/i18n/locales/${lang}/common.json`));
  for(const key of ["recap","nextPhoto","nextPractice"]){
   assert.equal(typeof guestTrial[key],"string",lang+" "+key);
   assert.ok(guestTrial[key].trim());
   assert.doesNotMatch(guestTrial[key],/Crew/);
  }
  assert.match(guestTrial.recap,/\{\{name\}\}/);
  assert.match(guestTrial.nextPhoto,/\{\{name\}\}/);
  assert.match(guestTrial.nextPractice,/\{\{name\}\}/);
 }
});

test("Teacher and games avoid mandatory Key onboarding; multi-role games disclose Live in 12 locales",()=>{
 const practice=read("web-spa/src/teacher/PracticePage.tsx");
 assert.ok(practice.indexOf('<GeminiSetupNotice compactLabel={t("practice.advancedKey")}/>')>practice.indexOf('crew-practice-friend-links'));
 assert.ok(practice.indexOf('<GeminiSetupNotice compactLabel={t("practice.advancedKey")}/>')<practice.indexOf('<GuideHub hideGeminiKey/>'));
 assert.doesNotMatch(practice,/<GeminiSetupNotice\/>/);
 const play=read("web-spa/src/games/CrewPlayHubPage.tsx");
 const scene=read("web-spa/src/games/RoleScene.tsx"),nav=read("web-spa/src/pages/crewNavigation.ts");
 assert.match(nav,/aiRequiredGameIds:ReadonlySet<string>=new Set\(\["nonsense","crazy-court"\]\)/);
 assert.match(play,/const required=gameRequiresAI\(id\)/);
 assert.match(play,/game.id==="1a2b"\?t\("playHub.discovery.dailyTag"\):t\("playHub.offlineOptional"\)/);
 assert.equal((play.match(/t\("playHub.discovery.liveTag"\)/g)||[]).length,2,"both AI cards disclose voice interaction");
 assert.doesNotMatch(play,/crew-play-access-note|Gemini Key|GeminiSetupNotice|playHub.voiceRequired|id:"taboo"/);
 assert.match(scene,/hasKey\?<button[\s\S]*?:<GuestDiscussionStarter sceneRoles=\{sceneRoles\}/);
 assert.match(scene,/openMeteredGuestSocket\(token/);
 assert.doesNotMatch(scene,/settings-gemini|preferLive:false/);
 for(const file of ["CrewPlayGamePage","FriendGomokuPage","NumberGamePage","MiniGameFrame"])assert.doesNotMatch(read("web-spa/src/games/"+file+".tsx"),/GeminiSetupNotice|geminiKey\(|useLiveSession/);
 for(const lang of ["zh-TW","zh-CN","en","de","es","fr","id","ja","ko","pt-BR","th","vi"]){
  const home=JSON.parse(read(`web-spa/src/i18n/locales/${lang}/home.json`));
  const common=JSON.parse(read(`web-spa/src/i18n/locales/${lang}/common.json`));
  assert.ok(home.world.chatHeading&&home.world.chatStart&&home.world.noVoice);
  assert.ok(home.world.modes.learn.description);
  for(const mode of ["chat","learn","fortune","play"])assert.ok(home.world.modes[mode].cta);
  assert.equal(home.portal.modes,undefined);
  assert.equal(home.playHub.accessNote,undefined);
  for(const field of ["liveTag","voiceIntro"])assert.doesNotMatch(home.playHub.discovery[field],/Gemini/i,lang+" "+field+" must not require a Key");
  assert.ok(home.playHub.offlineOptional?.trim(),lang+" offline label");
  assert.equal(common.guestTrial.homeStart,undefined);
  assert.ok(common.guestTrial.completeTitle.includes("{{name}}"));
  for(const key of ["usedUpTitle","usedMember","usedMemberNoCount","freeGames","freeVocabulary","freeFortune","aiFriend"])assert.ok(common.guestTrial[key]);
 }
});
