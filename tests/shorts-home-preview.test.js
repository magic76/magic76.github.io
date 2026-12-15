const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const read=file=>readFileSync(path.join(root,file),"utf8");

test("Photo Shorts and friend intents live in Chat; teacher hub stays focused",()=>{
 const home=read("web-spa/src/teacher/PracticePage.tsx");
 const chat=read("web-spa/src/pages/ChatSectionPage.tsx");
 const friendCards=read("web-spa/src/friends/FriendIntentCards.tsx");
 assert.doesNotMatch(home,/HomeShortsPreview|crew-daily-intents|crew-role-entry friend/);
 assert.match(chat,/<SectionFrame section="chat">/);
 assert.match(chat,/<FriendIntentCards\/>/);
 assert.match(chat,/<HomeShortsPreview maxPosts=\{3\}/);
 assert.match(friendCards,/intent=share/);
 assert.match(friendCards,/intent=speak/);
 assert.doesNotMatch(home,/CREW SHORTS · DEMO/);
});

test("Home preview uses network feed and preserves explicit friend chat navigation",()=>{
 const component=read("web-spa/src/teacher/HomeShortsPreview.tsx");
 assert.match(component,/fetchShortsFeed\(controller.signal\)/);
 assert.match(component,/shuffleShortsPosts\(value.posts\)/);
 assert.match(component,/setFeed\(\{\.\.\.value,posts:shuffleShortsPosts\(value.posts\)\}\)/);
 assert.ok(component.indexOf("shuffleShortsPosts(value.posts)")<component.indexOf("const seen=new Set<string>()"),"shuffle before friend dedupe and slicing");
 assert.match(component,/controller\.abort\(\)/);
 assert.match(component,/maxPosts=3/);
 assert.match(component,/\.slice\(0,maxPosts\)/);
 assert.match(component,/excludeFriendIds\.includes\(post\.friendId\)/);
 assert.match(component,/seen\.has\(post\.friendId\)/);
 assert.match(component,/gesture\.current/);
 assert.match(component,/ref=\{sliderRef\}/);
 assert.match(component,/crew-home-short-photo-overlay/);
 assert.match(component,/atEnd:element\.scrollWidth-element\.clientWidth-element\.scrollLeft<=3/);
 assert.match(component,/pullRef\.current>=72/);
 assert.match(component,/navigate\("\/teacher\/shorts"\)/);
 assert.match(component,/IntersectionObserver/);
 assert.match(component,/threshold:0.35/);
 assert.match(component,/data-visible/);
 assert.match(component,/prefers-reduced-motion: reduce/);
 assert.match(component,/shorts_chat_click/);
 assert.match(component,/posts\.map\(\(post,index\)=>/);
 assert.match(component,/loading=\{index===0\?"eager":"lazy"\}/);
 assert.match(component,/fetchPriority=\{index===0\?"high":undefined\}/);
 assert.match(component,/to=\{"\/teacher\/shorts\?post="\+encodeURIComponent\(post.id\)\}/);
 assert.match(component,/question\?shortsChatUrl\(post,undefined,question.index\):shortsChatUrl\(post,"details"\)/);
 assert.doesNotMatch(component,/crew-home-short-chat|\/friend\/live\?id=/);
 assert.match(component,/\/teacher\/shorts/);
 assert.match(component,/status==="error"/);
 assert.match(component,/feed\?\.source==="demo"/);
 assert.doesNotMatch(component,/import .*posts\.json|speechSynthesis|SpeechSynthesisUtterance/);
});

test("Home Shorts mobile cards scroll horizontally without a large JS gallery",()=>{
 const styles=read("web-spa/src/teacher/homeShorts.css");
 assert.match(styles,/display:flex/);
 assert.match(styles,/overflow-x:auto/);
 assert.match(styles,/scroll-snap-type:x proximity/);
 assert.match(styles,/crew-home-short-end/);
 assert.match(styles,/flex:0 0 clamp\(185px,23vw,235px\)/);
 assert.match(styles,/aspect-ratio:3\/4/);
 assert.match(styles,/object-fit:contain/);
 assert.doesNotMatch(styles,/aspect-ratio:4\/3/);
 const en=JSON.parse(read("web-spa/src/i18n/locales/en/teacher.json"));
 const zh=JSON.parse(read("web-spa/src/i18n/locales/zh-TW/teacher.json"));
 for(const language of [en,zh])for(const key of ["shortsTitle","shortsIntro","shortsAll","shortsChat","shortsLoading","shortsUnavailable","shortsDisclosure","shortsDemo","shortsPullHint","shortsReleaseHint"]){
  assert.ok(language.practice[key],key+" missing");
 }
});


test("Opening a home photo previews the selected full post instead of dialing Live",()=>{
 const preview=read("web-spa/src/teacher/HomeShortsPreview.tsx");
 const feed=read("web-spa/src/teacher/ShortsPage.tsx");
 const photo=preview.match(/<Link className="crew-home-short-photo"[\s\S]*?<\/Link>/)?.[0]||"";
 assert.match(photo,/\/teacher\/shorts\?post=/);
 assert.doesNotMatch(photo,/shortsChatUrl/);
 assert.match(preview,/crew-home-short-question/);
 assert.match(feed,/const focusPostId=searchParams\.get\("post"\)/);
 assert.match(feed,/ordered\.unshift\(\.\.\.ordered\.splice\(at,1\)\)/);
});

test("legacy share retains bounded seed validation and only the non-home portal loads a preview",()=>{
 const home=read("web-spa/src/pages/HomePage.tsx"),seed=read("web-spa/src/pages/homeShortsSeed.tsx"),renderer=read("scripts/ssg-renderer.mjs");
 const preview=read("web-spa/src/teacher/HomeShortsPreview.tsx");
 assert.match(home,/useState<ShortFeed\|null>\(\(\)=>publicShortsSeed\?\?readHomeShortsSeed\(\)\)/);
 assert.match(home,/const shouldLoadShorts=!shortsFeed&&\(sharedShort\|\|renderLegacy\)/);
 assert.match(home,/fetchShortsFeed\(controller.signal\)/);
 assert.doesNotMatch(home,/HomeShortsPreview|shortsNear|shortsStatus|\.crew-home-shorts/);
 assert.match(seed,/dataset\.crewSsgPath!==path/);
 assert.match(seed,/normalizeShortFeed\(raw\)/);
 assert.match(seed,/rank\.get\(a\.id\)!-rank\.get\(b\.id\)!/);
 assert.doesNotMatch(renderer,/homeShortsSeed|normalizeShortFeed/);
 const portal=read("web-spa/src/pages/VoicePortalPage.tsx");
 assert.match(portal,/const HomeShortsPreview=lazy\(\(\)=>import\("\.\.\/teacher\/HomeShortsPreview"\)/);
 assert.match(portal,/shortsNear\?<HomeShortsPreview maxPosts=\{3\} compact/);
 assert.match(portal,/\{showShorts&&<div className="vp-home-shorts" ref=\{shortsSlot\}/);
 assert.match(portal,/const showShorts=location\.pathname\.replace\([^\n]*==="\/portal"/);
 assert.doesNotMatch(portal,/\{isHome&&<div className="vp-home-shorts"/);
 assert.match(portal,/observer.observe\(node\)/);
 assert.doesNotMatch(portal,/fetchShortsFeed|homeShortsSeed|import \{HomeShortsPreview\}/);
 assert.match(preview,/clientReady\?shortsStoryFollowUps\(feed\?\.posts\|\|\[\]\):\[\]/);
 assert.match(preview,/rect\.right>bounds\.left&&rect\.left<bounds\.right/);
 assert.ok(preview.indexOf('card.dataset.photoEntered="true"')<preview.indexOf('slider.dataset.motionReady="true"'));
});

test("Koolo compact Shorts show the same first question they route to, or a fixed voice hook",async()=>{
 const preview=read("web-spa/src/teacher/HomeShortsPreview.tsx"),styles=read("web-spa/src/teacher/homeShorts.css"),mobile=read("web-spa/src/pages/mobileHome.css");
 assert.match(preview,/const question=replyMode\?undefined:shortsPhotoQuestions\(post,[^\n]*\)\[0\]/);
 assert.match(preview,/<\/>\}\s*<Link className="crew-home-short-question"/,"voice CTA is outside the compact/noncompact branch");
 assert.match(preview,/question\?\.label\|\|t\("home:shorts.hooksDetails"\)/);
 assert.match(preview,/t\("home:liveBubble.start"\)/);
 assert.match(preview,/trackUsageEvent\("shorts_hook_click","shorts_home"\);trackUsageEvent\("shorts_chat_click","shorts_home"\)/);
 assert.match(styles,/\.crew-home-short-question\{[^}]*min-height:44px/);
 assert.doesNotMatch(mobile,/\.cmh-shorts \.crew-home-short-question[^}]*display:none/);
 const {stripTypeScriptTypes}=require("node:module");
 const source=stripTypeScriptTypes(read("web-spa/src/teacher/shortsSocial.ts"),{mode:"strip"});
 const social=await import("data:text/javascript;charset=utf-8,"+encodeURIComponent(source));
 const post={id:"zoe-20261215",friendId:"zoe",caption:"A quiet day.",openers:["What surprised you today?","How did you feel?"]};
 const translate=key=>key;
 const question=social.shortsPhotoQuestions(post,translate)[0];
 const url=new URL(social.shortsChatUrl(post,undefined,question.index),"https://example.test");
 assert.equal(url.pathname,"/friend/live");
 assert.equal(url.searchParams.get("post"),post.id);
 assert.equal(url.searchParams.get("q"),"0");
 assert.equal(social.shortsSelectedQuestion(post,url.searchParams.get("q"),translate),question.label);
 assert.ok(!url.href.includes(encodeURIComponent(question.label)));
 assert.match(social.shortsQuestionOpeningHint(question.label),/FIRST spoken response/);
 assert.match(social.shortsQuestionOpeningHint(question.label),/leave room for a reply/);
 const generic={...post,openers:undefined};
 assert.deepEqual(social.shortsPhotoQuestions(generic,translate),[]);
 const fallback=new URL(social.shortsChatUrl(generic,"details"),"https://example.test");
 assert.equal(fallback.searchParams.get("hook"),"details");
 assert.equal(fallback.searchParams.has("q"),false);
 const locales=JSON.parse(read("config/ui-locales.json")).locales;
 for(const {code} of locales){
  const home=JSON.parse(read("web-spa/src/i18n/locales/"+code+"/home.json"));
  assert.ok(home.liveBubble.start.trim(),code);
  assert.ok(home.shorts.hooksDetails.trim(),code);
 }
});
