import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
const read=path=>readFileSync(path,"utf8");
test("canonical Learn and Chat use normal chrome without retired role landing exception",()=>{
 const chrome=read("web-spa/src/components/AppChrome.tsx");
 const app=read("web-spa/src/App.tsx"),controls=read("web-spa/src/components/HeaderControls.tsx");
 assert.doesNotMatch(chrome,/rolesLanding|\/teacher\/roles/);
 assert.match(app,/<Route path="\/learn" element=\{<AppChrome product="teacher"><LearnSectionPage languageGate=\{languageGate\}\/>&?\s*<\/AppChrome>\}/);
 assert.match(app,/<Route path="\/chat" element=\{<AppChrome product="home"><ChatPage\/><\/AppChrome>\}/);
 assert.match(chrome,/<span className="app-title">/);
 assert.match(chrome,/<LanguageSwitcher\/>/);
 assert.match(chrome,/const sharedHeader=!legacyHeader&&!isFortuneDomain\(\)&&product!=="fortune"&&!headerAction;/);
 assert.match(chrome,/<div className="app-header-actions">\{sharedHeader\?<HeaderControls\/>:/);
 assert.match(controls,/<LanguageSwitcher\/>/);
 assert.match(controls,/<Link className="crew-header-settings-link" to="\/settings">/);
 assert.match(chrome,/<img className="app-wordmark" src="\/brand\/koolo-wordmark-sticker\.png"/);
 assert.ok(existsSync("web-spa/public/brand/koolo-wordmark-sticker.png"));
});
test("retired role page and tabs are absent, while the friend directory remains available",()=>{
 const app=read("web-spa/src/App.tsx"),friends=read("web-spa/src/friends/FriendsPage.tsx"),tutor=read("web-spa/src/teacher/TutorPage.tsx");
 assert.equal(existsSync("web-spa/src/teacher/RolesPage.tsx"),false);
 assert.doesNotMatch(app,/RolesPage|crew-role-switcher/);
 assert.doesNotMatch(friends,/<span className="kicker">\{t\("kicker"\)\}<\/span>/);
 assert.doesNotMatch(tutor,/CREW TEACHER/);
 assert.match(friends,/t\("all"\)/);
 assert.match(app,/return custom\?<CustomFriendsPage\/>:directory\?<FriendsPage\/>:<ChatSectionPage\/>/);
 for(const page of [friends,tutor])assert.ok(Buffer.byteLength(page)<26000);
});

test("public share stays in the common header and excludes private routes",()=>{
 const header=read("web-spa/src/components/HeaderControls.tsx"),share=read("web-spa/src/components/PageShareButton.tsx"),tools=read("web-spa/src/lib/shareTools.ts");
 assert.match(header,/<PageShareButton/);
 assert.match(share,/if\(!surface\)return null/);
 assert.match(share,/publicShareUrl\(surface,locale,path\)/);
 assert.match(share,/nativeShare\(\{title,text:labels.invite,url\}\)/);
 assert.match(share,/result==="unsupported"/);
 assert.doesNotMatch(share,/location\.href|location\.search|location\.hash|["']\/me["']|["']\/account["']|["']\/teacher\/live["']/);
 assert.match(tools,/utm_source","koolo_share"/);
 assert.match(tools,/AbortError/);
});
