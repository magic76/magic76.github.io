const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=p=>fs.readFileSync(p,"utf8");
test("Gemini setup belongs to Account without requiring sign-in or duplicating Key storage",()=>{
 const account=read("web-spa/src/pages/AccountPage.tsx");
 const settings=read("web-spa/src/pages/SettingsPage.tsx");
 const chrome=read("web-spa/src/components/AppChrome.tsx");
 const panel=read("web-spa/src/pages/GeminiConnectionPanel.tsx");
 const notice=read("web-spa/src/components/GeminiSetupNotice.tsx");
 assert.match(account,/<GeminiConnectionPanel section="key"\/>/);
 assert.match(settings,/<GeminiConnectionPanel section="voice"\/>/);
 assert.match(account,/crew-account-ai/);
 assert.doesNotMatch(account,/crew-account-settings-links|crew-account-preferences/);
 assert.match(account,/\{geminiFirst\?aiPanel:signInPanel\}/);
 assert.match(account,/if\(geminiFirst\)return;\s*const controller=new AbortController\(\)/);
 assert.match(settings,/navigate\("\/account"\+location\.search\+"#settings-gemini",\{replace:true\}\)/);
 assert.match(notice,/\/account\?returnTo=/);
 assert.doesNotMatch(chrome,/crew-key-status-placeholder|t\("gemini\.pending"\)/);
 assert.equal((account.match(/<GeminiConnectionPanel/g)||[]).length,1);
 assert.ok(panel.includes('section!=="voice"')&&panel.includes('(section==="voice"||configured)'));
 assert.ok(panel.includes("clearGeminiKey()"),"Account can clear a stored key");
});
test("Account AI settings retain per-device privacy warning and translated labels",()=>{
 for(const lang of ["zh-TW","en"]){
  const translations=JSON.parse(read("web-spa/src/i18n/locales/"+lang+"/common.json"));
  for(const key of ["aiSettings","aiIntro","preferences","voiceSettings","learningSettings","dataSettings","deviceSettings"]){
   assert.ok(translations.auth[key],lang+" auth."+key);
  }
  assert.match(translations.auth.localData,/Gemini/);
 }
});

test("BYOK has one primary My entry, legacy settings recovery, and both quota recovery flows",()=>{
 const my=read("web-spa/src/pages/MyAccountGroups.tsx");
 const settings=read("web-spa/src/pages/SettingsPage.tsx");
 const voice=read("web-spa/src/live/GuestLiveStarter.tsx");
 const text=read("web-spa/src/live/GuestKeyRecovery.tsx");
 assert.doesNotMatch(my,/MyAiSettingsCard|saveGeminiKey\(|clearGeminiKey\(/);
 assert.match(my,/const keyStatus=ready\?geminiVerified\(\)/);
 assert.match(my,/<AccountRow to="\/account#settings-gemini"[^\n]+auth\.byokTitle/);
 assert.match(my,/to="\/account#settings-gemini"/);
 assert.doesNotMatch(settings,/<Link to="\/account#settings-gemini">/);
 assert.match(settings,/\{!canChooseModel&&<Link[^>]+to="\/account#settings-gemini"/);
 assert.equal((my.match(/to="\/account#settings-gemini"/g)||[]).length,1);
 assert.match(voice,/to=\{keySetupTo\}[^\n]*auth\.byokSetup/);
 assert.match(text,/to=\{continueTo\}[^\n]*auth\.byokSetup/);
 for(const {code} of JSON.parse(read("config/ui-locales.json")).locales){
  const {auth}=JSON.parse(read("web-spa/src/i18n/locales/"+code+"/common.json"));
  for(const key of ["byokTitle","byokBenefit","byokSetup","byokManage","byokFree","byokPending","byokActive","byokPolicy"])assert.ok(auth[key],code+" auth."+key);
 }
});

test("Gemini Key removal is visible in both configured states, confirmed, and resets local key state",()=>{
 const panel=read("web-spa/src/pages/GeminiConnectionPanel.tsx");
 const runtime=read("web-spa/src/lib/runtime.ts");
 assert.equal((panel.match(/onClick=\{removeKey\}/g)||[]).length,2);
 assert.match(panel,/!showSetup&&configured\?/);
 assert.match(panel,/\{configured&&<>[\s\S]*?onClick=\{removeKey\}/);
 assert.doesNotMatch(panel,/crew-account-key-clear/);
 const removal=panel.slice(panel.indexOf(" function removeKey(){"),panel.indexOf(" async function checkMicrophone(){"));
 assert.match(removal,/if\(!geminiKey\(\)\|\|voiceBusy\|\|validating\)return/);
 assert.match(removal,/if\(!window\.confirm\([\s\S]*?\)\)return;\s*clearGeminiKey\(\)/);
 assert.match(removal,/setKey\(""\);setRemember\(false\);setVerified\(false\);setKeyStatus\(t\("gemini.clearedKey"\)\);setShowSetup\(true\)/);
 assert.match(removal,/setVoiceResult\("idle"\)/);
 assert.match(runtime,/export function clearGeminiKey\(\)\{setGeminiVerified\(false\);localStorage\.removeItem\("crew_gemini_api_key"\);sessionStorage\.removeItem\("crew_gemini_api_key_session"\);emitGeminiKeyChanged\(\)\}/);
});

test("guest account prompt is a single label and balance status uses the compact value column",()=>{
 const my=read("web-spa/src/pages/MyAccountGroups.tsx");
 assert.ok(my.includes('session?.enabled&&!session.user?t("common:auth.choose")'));
 assert.ok(my.includes('title={accountTitle} detail={detail}'));
 assert.ok(my.includes('const detail=session?.user?t("common:auth.signedIn"):undefined'));
 assert.ok(my.includes(':creditDetail}</AccountRow>'));
 assert.ok(my.includes('paidDetail={creditDetail}'));
});

test("Account distinguishes failed OAuth verification from an existing session and consumes only failure parameters",()=>{
 const {stripTypeScriptTypes}=require("node:module");
 const source=stripTypeScriptTypes(read("web-spa/src/lib/accountAuthNotice.ts"),{mode:"strip"}).replace(/^export /gm,"");
 const {accountAuthNoticeKey,consumeAccountAuthError,readLineAuthCode}=new Function(source+"\nreturn {accountAuthNoticeKey,consumeAccountAuthError,readLineAuthCode};")();
 assert.equal(readLineAuthCode(new URLSearchParams("auth_error=failed&auth_diag=L11")),"L11");
 assert.equal(readLineAuthCode(new URLSearchParams("auth_error=failed&auth_diag=anything")),null);
 assert.equal(readLineAuthCode(new URLSearchParams("auth_diag=L11")),null);
 for(const reason of ["failed","cancelled","unavailable","unexpected"]){
  assert.equal(accountAuthNoticeKey(reason,true),"auth.verificationIncomplete");
 }
 assert.equal(accountAuthNoticeKey("failed",false),"auth.failed");
 assert.equal(accountAuthNoticeKey("cancelled",false),"auth.cancelled");
 assert.equal(accountAuthNoticeKey("unavailable",false),"auth.unavailable");
 assert.equal(accountAuthNoticeKey(null,true),null);
 const query=new URLSearchParams("auth_error=failed&auth_stage=state&auth_reason=invalid_grant&auth_diag=L12&link=review&other=keep");
 assert.equal(consumeAccountAuthError(query).toString(),"link=review&other=keep");
 assert.equal(query.get("auth_error"),"failed","do not mutate router search params");
 assert.equal(consumeAccountAuthError(new URLSearchParams("link=failed")),null);
 const page=read("web-spa/src/pages/AccountPage.tsx");
 assert.match(page,/!loading&&state\?accountAuthNoticeKey\(authNotice,Boolean\(state.user\)\)/);
 assert.match(page,/consumeAccountAuthError\(new URLSearchParams\(location.search\)\)/);
 assert.match(page,/replace:true,state:location.state/);
 assert.match(page,/setAuthNotice\(null\)/);
 assert.match(page,/catch\{setError\(t\("auth.signOutFailed"\)\)\}/);
 assert.match(page,/<AccountLinkPanel/);
 for(const {code} of JSON.parse(read("config/ui-locales.json")).locales){
  const {auth}=JSON.parse(read("web-spa/src/i18n/locales/"+code+"/common.json"));
  for(const key of ["verificationIncomplete","signOutFailed"])assert.ok(auth[key],code+" auth."+key);
 }
});

test("public Settings has three categories, keeps legacy links, and explains local history deletion",()=>{
 const settings=read("web-spa/src/pages/SettingsPage.tsx");
 const panel=read("web-spa/src/pages/GeminiConnectionPanel.tsx");
 const index=settings.slice(settings.indexOf("<nav className="),settings.indexOf("</nav>")+6);
 assert.deepEqual([...index.matchAll(/hash:"#(settings-[a-z]+)"/g)].map(match=>match[1]),["settings-learning","settings-data","settings-device"]);
 assert.ok(settings.includes('hash==="#settings-interface"?"settings-learning"'));
 assert.ok(settings.includes('hash==="#live-model-settings"?"settings-advanced"'));
 const learning=settings.slice(settings.indexOf('<section id="settings-learning"'),settings.indexOf('activeCategory==="settings-voice"&&<div'));
 for(const label of ["group.targetLanguage","group.nativeLanguage","<LanguageSwitcher"])assert.ok(learning.includes(label));
 assert.match(settings,/<details className="section panel crew-settings-data-management">[\s\S]*?<\/details>/);
 assert.match(settings,/window.confirm\(t\("group.clearLocalScope"\)/);
 assert.match(settings,/\["teacher","story","fortune","teacher_pronunciation","teacher_textbook"\]/);
 assert.match(settings,/\{showOverview&&<div className="crew-settings-footer"><BuildVersion\/><\/div>\}/);
 assert.match(panel,/section!=="voice"&&\(configured\|\|admin\)[^\n]+to="\/settings#settings-advanced"/);
 assert.match(panel,/section!=="voice"&&<button[^\n]+!configured\|\|!verified[^\n]+testVoice\(\)/);
 for(const {code} of JSON.parse(read("config/ui-locales.json")).locales){
  const {group}=JSON.parse(read("web-spa/src/i18n/locales/"+code+"/settings.json"));
  for(const key of ["dataManagement","clearLocalScope","byokTestScope"])assert.ok(group[key],code+" "+key);
 }
});


test("My remains an account-only hub with one support group and gated admin tools",()=>{
 const me=read("web-spa/src/pages/MeSectionPage.tsx"),my=read("web-spa/src/pages/MyAccountGroups.tsx");
 assert.match(me,/<MyAccountGroups\/>/);
 for(const hidden of ["/fortune/purchases","/story/me","/explore/translate"])assert.ok(!(me+my).includes(hidden),"removed My shortcut "+hidden);
 assert.doesNotMatch(my,/label\("content"\)|items\.filter/);
 const ordinary=my.slice(my.indexOf('return <>',my.indexOf('export function MyAccountGroups')),my.indexOf('{PAID_ACCOUNT_FEATURES_PUBLIC&&'));
 assert.deepEqual([...ordinary.matchAll(/<AccountRow to="([^"]+)"/g)].map(m=>m[1]),["/account","/me/voice-credits","/account#settings-gemini","/settings","/purchase-info","/feedback?from=%2Fme"]);
 assert.match(ordinary,/href="mailto:cs@koolo\.app"/);
 assert.match(ordinary,/<div className="koolo-account-list koolo-account-identity">[\s\S]*?<AccountRow to="\/account"[\s\S]*?<AccountRow to="\/me\/voice-credits"[\s\S]*?<\/div>/);
 assert.equal((ordinary.match(/<section className="koolo-account-group">/g)||[]).length,1);
 assert.match(my,/const PAID_ACCOUNT_FEATURES_PUBLIC=false/);
 assert.match(my,/<KooloAdminEntry>\{!PAID_ACCOUNT_FEATURES_PUBLIC&&<AccountRow to="\/me\/orders"/);
});
