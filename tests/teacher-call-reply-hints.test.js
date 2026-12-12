import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(path,"utf8");
const page=read("web-spa/src/teacher/LivePage.tsx");
const bubbles=read("web-spa/src/friends/FriendCallBubbleList.tsx");
const hook=read("web-spa/src/live/useSuggestedReplies.ts");
const session=read("web-spa/src/live/useLiveSession.ts");
test("teacher call removes status dot from teacher avatar",()=>{
 const header=read("web-spa/src/teacher/TeacherCallHeaderButtons.tsx");
 const avatar=read("web-spa/src/teacher/TeacherAvatar.tsx");
 const style=read("web-spa/src/teacher/teacherCall.css");
 // Verify the connected and pre-call portrait owners, not the old inline DOM.
 assert.match(page,/\{!voiceConnected&&!endingCourse&&<div className="live-identity">/);
 assert.match(page,/if\(leavingCall\)return <main[^>]*><p role="status">/);
 assert.match(page,/<TeacherPrecallPortrait profile=\{profile\} state=\{presenceState\}\/>/);
 assert.match(page,/<TeacherHeaderIdentity live=\{live\} profile=\{profile\} language=\{s.targetLanguage\} connected=\{voiceConnected&&!endingCourse\}\/>/);
 assert.match(header,/export function TeacherPrecallPortrait[\s\S]*?className="teacher-presence-shell" data-state=\{state\}[\s\S]*?className="teacher-presence-orbit" aria-hidden="true"[\s\S]*?<TeacherAvatar profile=\{profile\}\/>/);
 assert.match(header,/className="teacher-header-portrait" data-speaking=\{speaking\}(?:(?!<\/button>)[\s\S])*?<TeacherAvatar profile=\{profile\} decorative\/><\/button>/);
 assert.match(header,/connected&&expanded&&createPortal\([\s\S]*?className="teacher-floating-portrait-button" data-speaking=\{speaking\}(?:(?!<\/button>)[\s\S])*?<TeacherAvatar profile=\{profile\} decorative\/><\/button>/);
 assert.match(avatar,/className=\{"teacher-avatar-image "\+className\}/);
 for(const source of [page,header,avatar])assert.doesNotMatch(source,/\blive-presence-dot\b/);
 // Preserve speaking feedback and the reduced-motion contract.
 assert.match(header,/const speaking=connected&&live.state==="speaking"/);
 assert.match(style,/\.teacher-header-portrait\[data-speaking="true"\],\.teacher-floating-portrait-button\[data-speaking="true"\]\{[^}]*box-shadow:/);
 assert.match(style,/\.teacher-floating-portrait-button\[data-speaking="true"\]::after\{[^}]*animation:teacher-portrait-speak/);
 assert.match(style,/@media\(prefers-reduced-motion:reduce\)\{\.teacher-call-page[^}]*\.teacher-presence-orbit[^}]*animation:none!important;transition:none!important/);
 assert.match(style,/@media\(prefers-reduced-motion:reduce\)\{\.teacher-floating-portrait-button,\.teacher-floating-portrait-button\[data-speaking="true"\]::after\{animation:none!important;transition:none!important/);
});
test("teacher generates two or three suggestions after a valid completed AI reply",()=>{
 assert.match(page,/useSuggestedReplies\(\{language:s\.targetLanguage,nativeLanguage:s\.nativeLanguage,guestAuxiliary:Boolean\(guestAuxiliaryToken\)\}\)/);
 assert.doesNotMatch(page,/onInputSpeech:replyHints\.onInputSpeech/);
 assert.match(page,/if\(_turn\.hasValidOutput&&_turn\.output\?\.trim\(\)\)replyHints\.generate\(completedTurns\)/);
 assert.match(page,/completedAssists=\{replyHints\.assists\}/);
 assert.match(page,/suggestionsEnabled=\{replyHints\.enabled\}/);
 assert.match(bubbles,/replies\.slice\(0,3\)/);
});
test("latest-only hints require a BYOK key or an authorized guest grant",()=>{
 assert.match(hook,/setAssists\(new Map\(\[\[id,\{replies\}\]\]\)\)/);
 assert.match(hook,/requestedTurns\.current\.has\(id\)/);
 assert.match(hook,/suggestWithProvider\(turns,language,nativeLanguage,controller\.signal\)/);
 assert.match(bubbles,/completedAssists\.get\(turns\[key\]\?\.id/);
 assert.match(hook,/!controller\.signal\.aborted&&activeRef\.current/);
 assert.match(hook,/pending\.current\?\.abort\(\)/);
 assert.match(hook,/if\(!activeRef\.current\|\|\(!guestAuxiliary&&!geminiKey\(\)\)/);
 assert.match(session,/if\(!guestModeRef\.current\)configRef\.current\.onTurnComplete\?/);
 assert.ok(Buffer.byteLength(page)<=26000);
});
