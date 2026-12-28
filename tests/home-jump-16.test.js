const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const read=filename=>fs.readFileSync(path.join(root,filename),"utf8");
const locales=["de","en","es","fr","id","ja","ko","pt-BR","th","vi","zh-TW"];

test("#16: primary CTAs reflect verified return state without quota-dependent wording",()=>{
 const mobile=read("web-spa/src/pages/MobileHomePage.tsx");
 const desktop=read("web-spa/src/pages/DesktopHomePage.tsx");
 const portal=read("web-spa/src/pages/HomePortal.tsx");
 const button=(text,cls)=>text.match(new RegExp('className="'+cls+'"[^\\n]*<Icon[^\\n]*?<\\/Link>'))?.[0];
 const friendSlide=mobile.slice(mobile.indexOf('className={"cmh-slide cmh-zoe"'),mobile.indexOf('className="cmh-slide cmh-slide-friends"'));
 const mobileCta=button(friendSlide,"cmh-zoe-primary");
 const desktopCta=desktop.slice(desktop.indexOf('<Link to={voiceTo}'),desktop.indexOf('</section>'));
 assert.ok(mobileCta&&desktopCta,"mobile and desktop primary buttons remain present");
 assert.ok(mobileCta.includes('t(friendResume?"chatChoices.resume":"showcase29.voice")'));
 assert.ok(desktopCta.includes('t(friend?"chatChoices.resume":"showcase29.desktop.voice")'));
 assert.match(desktopCta,/to=\{voiceTo\}/);
 assert.match(mobileCta,/<Icon name="chat"\/>/);
 assert.match(desktopCta,/className="kdh-feature kdh-feature-zoe"/);
 assert.match(desktopCta,/beginHomeFriendJourney\(id\|\|"zoe",Boolean\(friend\)\)/);
 const friendActions=friendSlide.split('className="cmh-zoe-actions"')[1].split("</div>")[0];
 assert.doesNotMatch(friendActions,/showcase29\.textZoe/);
 assert.match(friendActions,/openFriendDirectory:true/);
 assert.equal((desktopCta.match(/<Link\b/g)||[]).length,1);
 assert.doesNotMatch(desktopCta,/kdh-secondary|showcase29\.desktop\.text/);
 assert.doesNotMatch(mobileCta,/trialAvailable|hasKey\s*\?|exhausted\s*\?/);
 assert.doesNotMatch(desktopCta,/trialAvailable|hasKey\s*\?|exhausted\s*\?/);
 const copy=portal.match(/className="crew-portal-cta-label">([\s\S]*?)<\/span>/)?.[1];
 assert.ok(copy?.includes('t("world.chatStableWith",{name:friendName})'));
 assert.doesNotMatch(copy,/trialAvailable|hasKey\s*\?|exhausted\s*\?/);
});

test("#16: all eleven localized primary labels are neutral and JSON leaves remain strings",()=>{
 const verify=(item,p)=>{
  if(typeof item==="string")return;
  assert.ok(item&&typeof item==="object"&&!Array.isArray(item),"non-string leaf at "+p);
  for(const [key,value] of Object.entries(item))verify(value,p+"."+key);
 };
 for(const locale of locales){
  const resource=JSON.parse(read("web-spa/src/i18n/locales/"+locale+"/home.json"));
  verify(resource,locale);
  assert.ok(resource.showcase29.voice.trim(),locale);
  assert.equal(resource.showcase29.voice,resource.showcase29.desktop.voice,locale);
  assert.equal(resource.world.chatStableWith,resource.world.chatWithFriend,locale);
  assert.ok(resource.world.chatStableWith.includes("{{name}}"),locale);
 }
});
