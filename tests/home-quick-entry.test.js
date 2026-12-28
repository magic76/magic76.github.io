const {test}=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.resolve(__dirname,"..",p),"utf8");
const base="web-spa/src/pages/";
const css=read(base+"homeLiveBubble.css");
const mobile=read(base+"MobileHomePage.tsx");
const desktop=read(base+"HomePortal.tsx");
const locales=["de","en","es","fr","id","ja","ko","pt-BR","th","vi","zh-TW"];

test("no floating shortcut on phones or cramped 768–1099 frame; desktop stays outside content",()=>{
 assert.match(css,/@media\(max-width:767px\)\{\.crew-home-live-bubble\{display:none!important\}\}/);
 assert.match(css,/@media\(min-width:768px\) and \(max-width:1099px\)\{\.crew-home-live-bubble\{display:none\}\}/);
 assert.match(read(base+"homeDesktopLayout.css"),/right:max\(8px,calc\(\(100vw - var\(--crew-desktop-home-frame\)\) \/ 2 - 86px\)\)/);
 assert.match(css,/body:has\(\.crew-update-notice\) \.crew-home-live-bubble\{display:none\}/);
 assert.match(css,/min-height:76px/);
 assert.match(css,/:focus-visible/);
 assert.match(css,/font-size:var\(--koolo-text-sm\)/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/white-space:normal/);
});
test("eleven localized hero/title/quick-entry strings; keep returning-friend path",()=>{
 assert.doesNotMatch(mobile,/copy\("一起聊聊吧！","Let's chat!"\)/);
 assert.match(mobile,/friendResume\?t\("layout2.resumeTitle",\{name:resumeFriend!\.name\}\):t\("mobileHero.title"\)/);
 assert.match(mobile,/t\(friendResume\?"chatChoices.returnPrompt":"chatChoices.prompt"\)/);
 assert.match(desktop,/t\("layout2.title",\{name:friendName\}\)/);
 for(const locale of locales){
  const home=JSON.parse(read(`web-spa/src/i18n/locales/${locale}/home.json`));
  for(const key of ["prompt","returnPrompt","funny","casual","resume","fresh","about"])assert.ok(home.chatChoices[key]?.trim(),locale+key);
  assert.match(home.chatChoices.about,/\{\{topic\}\}/,locale);
  for(const key of ["title","subtitle"])assert.ok(typeof home.mobileHero[key]==="string"&&home.mobileHero[key].trim(),locale+key);
  for(const key of ["heading","fortune","shorts"])assert.ok(typeof home.quickEntry[key]==="string"&&home.quickEntry[key].trim(),locale+key);
  assert.match(home.layout2.title,/\{\{name\}\}/,locale);
  assert.ok(home.layout2.title.length<70,locale+" desktop title too long");
  assert.ok(home.mobileHero.title.length<27,locale+" mobile title too long");
 }
});

test("homepage has one chat action and suggestions are optional inside voice calls",()=>{
 const desktopHome=read(base+"DesktopHomePage.tsx");
 const mobileHero=mobile.slice(mobile.indexOf('cmh-slide cmh-zoe'),mobile.indexOf('cmh-slide cmh-slide-friends'));
 const desktopHero=desktopHome.slice(desktopHome.indexOf('className="kdh-hero-content"'),desktopHome.indexOf('className="kdh-hero-visual"'));
 const desktopFriend=desktopHome.slice(desktopHome.indexOf('<Link to={voiceTo}'),desktopHome.indexOf('</section>'));
 // One direct chat action; the second link may only open the friend directory.
 const mobileLinks=mobileHero.match(/<Link [^\n]*?<\/Link>/g)||[];
 assert.equal((mobileHero.match(/<Link\b/g)||[]).length,2);
 assert.equal(mobileLinks.length,2);
 const primary=mobileLinks.filter(link=>link.includes('className="cmh-zoe-primary"'));
 const secondary=mobileLinks.filter(link=>link.includes('className="cmh-zoe-secondary"'));
 assert.equal(primary.length,1);
 assert.equal(secondary.length,1);
 assert.match(primary[0],/<Link to=\{voiceDestination\}[^>]*className="cmh-zoe-primary"/);
 assert.match(mobile,/const voiceDestination=resumeId\?"\/friend\/live\?id="\+encodeURIComponent\(resumeId\)/);
 assert.match(secondary[0],/<Link to="\/chat" state=\{\{openFriendDirectory:true\}\}[^>]*className="cmh-zoe-secondary"/);
 assert.equal((desktopHero.match(/<Link /g)||[]).length,2);
 assert.match(desktopHero,/<Link className="kdh-primary" to="\/teacher\/live"/);
 assert.match(desktopHero,/<Link className="kdh-secondary" to="\/learn" state=\{\{openTeacherPicker:true\}\}/);
 assert.equal((desktopFriend.match(/<Link /g)||[]).length,1);
 assert.match(desktopFriend,/className="kdh-feature kdh-feature-zoe"/);
 for(const hero of [mobileHero,desktopHero,desktopFriend]) {
  assert.doesNotMatch(hero,/HomeChatChoices|home-chat-choices/);
 }
 const conversation=read("web-spa/src/friends/FriendLiveConversation.tsx");
 const composer=read("web-spa/src/live/LiveComposer.tsx");
 assert.match(conversation,/useHomeFriendStarters\(fromHome&&voiceConnected&&live\.turns\.length===0/);
 assert.match(conversation,/\.\.\.homeStarters\]\.filter/);
 assert.match(composer,/quick\.map\(value=>.*onClick=\{\(\)=>void send\(value\)\}/);
});
