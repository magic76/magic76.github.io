const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=path=>fs.readFileSync(path,"utf8");
// KOOLO_IMMERSIVE_TEACHER_20261217: immersive teacher background + floating captions.
const stage=read("web-spa/src/live/CallAvatarStage.tsx");
const header=read("web-spa/src/teacher/TeacherCallHeaderButtons.tsx");
const live=read("web-spa/src/teacher/LivePage.tsx");
const friendAvatar=read("web-spa/src/friends/FriendCallAvatar.tsx");
const bubbles=read("web-spa/src/friends/FriendCallBubbleList.tsx");
const css=read("web-spa/src/teacher/teacherImmersive.css");
const gate=css.match(/body:has\(\.teacher-live-stage>\.call-avatar-expanded\[data-immersive\]\):not\(:has\(\.teacher-call-page :is\(([^)]*(?:\([^)]*\))?[^)]*)\)\)\)/);

test("immersive marker only reaches the expanded portrait of teacher free-speech calls",()=>{
 assert.match(stage,/immersive=false/);
 assert.match(stage,/className="call-avatar-expanded" data-immersive=\{immersive\|\|undefined\}/);
 assert.match(header,/audio=\{avatarAudio\} immersive=\{movable\}>/);
 assert.match(header,/import "\.\/teacherImmersive\.css"/);
 // movable is pic: free speech only (no course, mission/roleplay, review or fortune) and no textbook material or ended course.
 assert.match(live,/movable=\{pic\}/);
 assert.match(live,/const pic=sp\.available&&!material&&!endingCourse/);
 assert.match(live,/const sp=useCallSpeechMode\(!course&&!mission&&!isRoleplay&&!isReview&&!fortuneKind,true\)/);
 // AI friend calls share CallAvatarStage but never opt in.
 assert.doesNotMatch(friendAvatar,/immersive/);
});

test("every overlay mode restores the existing stacked layout",()=>{
 assert.ok(gate,"immersive gate selector");
 const excluded=gate[1].split(",").map(s=>s.trim());
 for(const selector of [".picture-lesson",".br-practice",".teacher-still-camera",".teacher-shared-camera",".material-live-camera",".teacher-photo-draft",".call-photo-preview",".home-photo-preview",".inline-lesson-progress"])
  assert.ok(excluded.includes(selector),selector+" must suspend immersive mode");
 // Every immersive rule is behind the same gate, so removing an overlay restores immersion with CSS only.
 for(const rule of css.replace(/\/\*[\s\S]*?\*\//g,"").split("}").map(r=>r.trim()).filter(r=>r.includes("{")&&!r.startsWith("@keyframes")&&!/^(from|to)\{/.test(r)&&!r.startsWith("@media")))
  assert.ok(rule.replace(/^@media[^{]*\{/,"").trim().startsWith("body:has(.teacher-live-stage>.call-avatar-expanded[data-immersive])")||/^(from|to)/.test(rule.replace(/^@media[^{]*\{/,"").trim()),"ungated rule: "+rule.slice(0,80));
});

test("background layer is fixed, behind content, non-interactive and never blurred",()=>{
 assert.match(css,/\.teacher-live-stage>\.call-avatar-expanded\{[^}]*position:fixed[^}]*z-index:-1[^}]*pointer-events:none/);
 assert.match(css,/\.call-avatar-expanded-close\{[^}]*pointer-events:none/);
 assert.match(css,/canvas\{object-fit:cover;object-position:50% 0\}/);
 assert.doesNotMatch(css,/filter:blur/);
 assert.match(css,/rgba\(0,0,0,\.7\) 74%,#000 100%\)/);
});

test("captions float above the dock, grow upward to a cap and keep following on resize",()=>{
 assert.match(css,/\.friend-phone-captions\{flex:0 1 auto;max-height:46dvh;margin-top:auto/);
 assert.match(css,/\.teacher-call-header\{background:linear-gradient/);
 assert.match(bubbles,/new ResizeObserver\(\(\)=>\{if\(!followRef\.current\|\|touchStart\.current!==null\)return;pane\.scrollTop=pane\.scrollHeight/);
 assert.match(bubbles,/observer\.disconnect\(\)/);
});

test("reduced motion and wide screens are handled",()=>{
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{body:has[^{]*\.call-avatar-expanded\{animation:none\}\}/);
 assert.match(css,/@media\(min-aspect-ratio:4\/5\)/);
});

test("touched TSX files stay under 26,000 bytes",()=>{
 for(const file of ["web-spa/src/live/CallAvatarStage.tsx","web-spa/src/teacher/TeacherCallHeaderButtons.tsx","web-spa/src/friends/FriendCallBubbleList.tsx"])
  assert.ok(fs.statSync(file).size<26000,file);
});

test("overlay panels collapse the expanded immersive portrait instead of stacking it back into flow",()=>{
 assert.ok(gate,"immersive gate selector");
 const hide=css.match(/body:has\(\.teacher-live-stage>\.call-avatar-expanded\[data-immersive\]\):has\(\.teacher-call-page :is\(([^)]*(?:\([^)]*\))?[^)]*)\)\) \.teacher-live-stage>\.call-avatar-expanded\[data-immersive\]\{([^}]*)\}/);
 assert.ok(hide,"overlay collapse rule");
 assert.deepEqual(hide[1].split(",").map(x=>x.trim()),gate[1].split(",").map(x=>x.trim()),"collapse applies to exactly the overlays that suspend immersion");
 assert.match(hide[2],/(^|;)display:none(;|$)/);
 // Hiding is display-only, so the portal/canvas is never unmounted and the immersive background returns when the overlay closes.
 assert.doesNotMatch(stage,/display/);
});

test("teacher speaking with a render_reply/whiteboard card keeps the immersive portrait visible",()=>{
 // Regression: the Live policy asks the teacher to call render_reply before or during speech. That card renders inside the
 // caption thread as .teacher-visual-reply[data-visual-current="true"]; when it was in the gate the portrait got display:none
 // exactly while the teacher spoke (and stayed hidden after).
 const board=read("web-spa/src/teacher/InlineTeacherBoard.tsx");
 const policy=read("web-spa/src/teacher/liveReplyLayout.ts");
 assert.match(board,/className="teacher-visual-reply" data-visual-current=\{current\?"true":undefined\}/);
 assert.match(policy,/CALL render_reply once early, preferably before speaking, or during the explanation if already speaking/);
 assert.ok(gate,"immersive gate selector");
 const rules=css.replace(/\/\*[\s\S]*?\*\//g,"");
 assert.doesNotMatch(rules,/teacher-visual-reply|data-visual-current/,"caption cards must not suspend or collapse immersion");
 for(const selector of gate[1].split(",").map(x=>x.trim()))
  assert.doesNotMatch(selector,/visual-reply|speaking|data-state|live-orb|voice-dock|friend-phone-captions|friend-chat-bubbles/,selector+" is present while the teacher speaks");
 // Nothing tied to the speaking state may hide, fade or move the background portrait.
 assert.doesNotMatch(rules,/speaking|data-state/);
 const hide=rules.split("}").filter(r=>/\.call-avatar-expanded(\[data-immersive\])?\{display:none$/.test(r.trim()));
 assert.equal(hide.length,1,"only the overlay collapse rule hides the portrait");
});

test("teacher free speech opens the immersive background by default and remembers when the learner hides it",()=>{
 assert.match(stage,/const HIDDEN_PREF="koolo_teacher_immersive_hidden_v1"/);
 assert.match(stage,/try\{return localStorage\.getItem\(HIDDEN_PREF\)==="1"\}catch\{return false\}/);
 assert.match(stage,/if\(show\)localStorage\.removeItem\(HIDDEN_PREF\);else localStorage\.setItem\(HIDDEN_PREF,"1"\)/);
 assert.match(stage,/const autoOpen=immersive&&active&&!blocked&&ANIMATED_AVATAR_IDS\.has\(id\);/);
 assert.match(stage,/useState\(\(\)=>autoOpen&&!immersiveHidden\(\)\)/);
 assert.match(stage,/setExpanded\(autoOpen&&!immersiveHidden\(\)\)\},\[id,active,blocked,autoOpen\]/);
 // Only immersive calls persist the choice; AI friend calls never pass immersive, so they start collapsed and never touch HIDDEN_PREF.
 assert.match(stage,/if\(immersive\)rememberImmersive\(show\)/);
 // The one-time tap hint is skipped when the background already opened.
 assert.match(stage,/\|\|autoOpen&&!immersiveHidden\(\)\)return;/);
});

test("immersive background is the only teacher face: header shows a hide icon and captions keep only the name",()=>{
 assert.ok(gate,"immersive gate selector");
 const g=gate[0];
 assert.match(stage,/aria-label=\{label\} title=\{label\}/);
 assert.match(stage,/avatarExpand\.close":"avatarExpand\.open"/);
 assert.match(stage,/\{immersive&&<svg className="call-avatar-hide-icon"[^>]*aria-hidden="true"/);
 const iconCss=read("web-spa/src/live/callAvatarStage.css");
 assert.match(iconCss,/\.call-avatar-hide-icon\{display:none\}/,"icon hidden unless the gate shows it (no :has support keeps the avatar)");
 assert.ok(css.includes(g+' .teacher-call-header .call-avatar-control[data-expanded="true"]>.call-avatar-trigger>:not(.call-avatar-hide-icon){display:none}'));
 assert.ok(css.includes(g+' .teacher-call-header .call-avatar-control[data-expanded="true"] .call-avatar-hide-icon{display:block}'));
 assert.match(css,/call-avatar-control\[data-expanded="true"\]>\.call-avatar-trigger\{width:44px;height:44px/);
 assert.ok(css.includes(g+" .teacher-live-stage .friend-caption-avatar.teacher-call-caption-avatar{display:none}"));
 assert.match(bubbles,/className="friend-caption-avatar teacher-call-caption-avatar"/);
});
