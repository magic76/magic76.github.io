import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read=p=>fs.readFileSync(p,"utf8");
const page=read("web-spa/src/teacher/LivePage.tsx")+"\n"+read("web-spa/src/teacher/TeacherLiveQuickActions.tsx"),menu=read("web-spa/src/friends/FriendCallMenu.tsx");
const css=read("web-spa/src/friends/friendCall.css")+"\n"+read("web-spa/src/teacher/teacherCall.css");
test("#56 shared black stage and modal controls",()=>{
 for(const name of ["FriendCallMenu","FriendCallMenuTrigger","FriendCallControls","FriendCallCaptions","FriendChatHistory","friend-phone-stage","friend-live-page","friend-desktop-workspace","teacher-live-quick-actions","TeacherLiveTools"])assert.ok(page.includes(name),name);
 assert.match(page,/inCall open=\{callOptions\}/);
 assert.match(page,/<FriendCallMenu inCall open=\{callOptions\}/);
 assert.match(css,/background:#000/);
 assert.match(css,/border-radius:0/);
 assert.match(css,/\.friend-call-menu-trigger\{[^}]*width:44px;height:44px/);
 for(const name of ["Escape","previous.focus()","event.target===event.currentTarget","aria-modal=\"true\""])assert.ok(menu.includes(name),name);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
test("#56 eleven locales and size constraints",()=>{
 for(const l of ["zh-TW","en","ja","ko","fr","de","es","pt-BR","vi","th","id"]){const d=JSON.parse(read("web-spa/src/i18n/locales/"+l+"/voice.json"));for(const k of ["more","closeMenu","waitingForTeacher"])assert.ok(d.callCaptions[k],l+" "+k);assert.ok(d.friendLive.historySummary);}
 for(const p of ["teacher/LivePage.tsx","teacher/TeacherLiveResults.tsx","friends/FriendCallCaptions.tsx"])assert.ok(Buffer.byteLength(read("web-spa/src/"+p))<26000,p);
 assert.doesNotMatch(read("web-spa/src/teacher/teacherCall.css"),/font-size:(?:[0-9]|10|11)px/);
});

test("#56 light guest entry and teacher-language hint stay scoped and readable",()=>{
 const style=read("web-spa/src/teacher/teacherCall.css");
 const offer=".teacher-call-page .teacher-live-stage.friend-phone-stage .notice.guest-live-entry";
 const dock=".teacher-call-page .teacher-live-stage.friend-phone-stage .teacher-call-voice-dock>.notice";
 assert.ok(style.includes(offer+"{background:#fff;border:1px solid #4a4a4a;color:#202124;box-shadow:none}"));
 assert.ok(style.includes(offer+" strong{color:#202124}"));
 assert.ok(style.includes(offer+" .guest-live-key-link{color:#5045bd}"));
 assert.ok(style.includes(offer+" p{color:#5f6368}"));
 assert.ok(style.includes(dock+"{background:#fff;color:#202124}"));
 assert.ok(style.includes(dock+" p{color:#5f6368}"));
 const luminance=hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4).reduce((sum,c,i)=>sum+c*[0.2126,0.7152,0.0722][i],0);
 for(const color of ["202124","5f6368","5045bd"])assert.ok((1.05)/(luminance(color)+0.05)>=4.5,color+" contrast on white");
 assert.ok(style.includes("body.teacher-theme .friend-call-menu-panel .teacher-native-help.teacher-live-language-hint{background:#242424;color:#f5f5f5;"));
 for(const file of ["tests/crew-learning-p0-ux.test.js","tests/crew-learning-guided-review.test.js"]){
  assert.ok(read(file).includes('read("web-spa/src/teacher/LivePage.tsx")+"\\n"+read("web-spa/src/teacher/TeacherLiveResults.tsx")'),file);
 }
});
