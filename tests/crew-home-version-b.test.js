const test=require("node:test"),assert=require("node:assert/strict");
const {readFileSync}=require("node:fs"),path=require("node:path");
const read=pathName=>readFileSync(path.join(__dirname,"..",pathName),"utf8");
const locales=["zh-TW","en","de","es","fr","id","ja","ko","pt-BR","th","vi"];

test("B: the one CTA has a Zoe portrait, honest per-role text and direct destinations",()=>{
 const src=read("web-spa/src/pages/HomePortal.tsx"),rail=read("web-spa/src/pages/HomeModeRail.tsx");
 assert.equal((src.match(/className="crew-portal-cta"/g)||[]).length,1);
 assert.match(src,/const HOME_ZOE=ZOE\+"&from=home"/);
 assert.match(src,/const destination=exhausted\?"\/account#settings-gemini":shortsDestination/);
 assert.match(src,/friendId==="zoe"\?HOME_ZOE/);
 assert.match(src,/const teacherDestination=exhausted\?"\/account#settings-gemini"/);
 for(const target of ["/teacher/live?lesson=daily_u1_l1","/fortune/reading?mode=tarot","/games/1a2b"])
  assert.ok(rail.includes('to:"'+target+'"'));
 assert.match(src,/src=\{"\/assets\/friends\/crew_friend_"\+\(selectedPost\?\.friendId\|\|friendId\)\+"\.webp"\} alt=""/);
 assert.match(src,/const target=destination/);
  assert.match(src,/world\.chatStableWith/);
 assert.match(src,/!hasKey&&<div className="crew-portal-status-slot"/);

});

test("B: intent warming and feedback are only UI/network hint, not privilege escalation",()=>{
 const src=read("web-spa/src/pages/HomePortal.tsx");
 const field=read("web-spa/src/pages/PortalParticleField.tsx");
 assert.match(src,/onPointerDown=\{warmFriendStart\}/);
 assert.match(src,/onTouchStart=\{warmFriendStart\}/);
 assert.match(src,/onFocus=\{warmFriendStart\}/);
 assert.match(src,/onMouseEnter=\{warmFriendStart\}/);
 assert.match(src,/import\("\.\.\/friends\/FriendLivePage"\)/);
 assert.match(src,/link.rel="preconnect";link.href="https:\/\/challenges.cloudflare.com"/);
 assert.match(src,/setPreparing\(true\)/);
 assert.match(src,/if\(!reduced\)setLaunching\(true\)/);
 assert.match(src,/launching=\{launching\}/);
 assert.match(src,/window.setTimeout\(\(\)=>navigate\(target\),120\)/);
 assert.match(field,/setLaunching\(launching\)/);
 const css=read("web-spa/src/pages/homePortal.css");
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/\.crew-portal-cta \.crew-portal-cta-label\{[^}]*overflow-wrap:break-word/);
});

test("B: homepage referrals frontload the existing manual guest gate, focus only after validation",()=>{
 const live=read("web-spa/src/friends/FriendLiveConversation.tsx");
 const starter=read("web-spa/src/live/GuestLiveStarter.tsx");
 assert.match(live,/params.get\("from"\)==="home"&&HOME_FRIEND_IDS.includes\(params.get\("id"\)\|\|""\)&&!shortsPost&&!geminiKey\(\)/);
 const identity=live.indexOf('<FriendCallAvatar '),first=live.indexOf('homeFirstAction?<div className="friend-shorts-first-action"'),switcher=live.indexOf('<LanguageModePicker role="friend"');
 assert.ok(identity>=0&&identity<first&&first<switcher);
 assert.match(live,/!shortsPost&&!homeFirstAction&&\(!homePhoto\.file\|\|homePhoto\.confirmed\)\?voiceStart:null/);
 assert.match(live,/\{homeFirstAction\?<div className="friend-shorts-first-action"[^\n]*\{voiceStart\}<\/div>:null\}/);
 assert.match(live,/focusStartOnVerified=\{homeFirstAction\}/);
 assert.match(starter,/phase==="ready"&&\(!verificationRequired\|\|challenge\)\)startButton\.current\?\.focus\(\{preventScroll:true\}\)/);
 assert.match(starter,/<button ref=\{startButton\} type="button" className="btn" disabled=\{!paidStart&&verificationRequired&&!challenge\} onClick=\{\(\)=>void begin\(\)\}\>/);
 assert.match(starter,/async function begin\(\)/);
 assert.match(starter,/getUserMedia\(\{audio:true\}\)/);
});

test("B: all eleven locales translate the new promise and first-gesture copy",()=>{
 for(const locale of locales){
  const world=JSON.parse(read(`web-spa/src/i18n/locales/${locale}/home.json`)).world;
  for(const key of ["chatTrial","chatNeutral","teacherTrial","preparing"])
   assert.ok(typeof world[key]==="string"&&world[key].trim(),locale+":"+key);
  for(const mode of ["learn","fortune","play"])
   assert.ok(world.modes[mode].cta.trim(),locale+":"+mode);
  assert.match(world.chatTrial,/\S/);assert.doesNotMatch(world.chatTrial,/5/);assert.match(world.teacherTrial,({"zh-TW":/免費/,en:/free/i,de:/kostenlos/i,es:/gratis/i,fr:/gratuit/i,id:/gratis/i,ja:/無料/,ko:/무료/,"pt-BR":/grátis/i,th:/ฟรี/,vi:/miễn phí/i})[locale],locale);assert.doesNotMatch(world.teacherTrial,/\d/,locale);
 }
});
