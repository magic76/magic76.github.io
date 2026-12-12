const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");

test("account identity and wallet do not advertise daily free voice time",()=>{
 const account=read("web-spa/src/pages/AccountPage.tsx");
 const my=read("web-spa/src/pages/MyAccountGroups.tsx");
 const wallet=read("web-spa/src/pages/VoiceCreditsPage.tsx");
 for(const source of [account,my,wallet])assert.doesNotMatch(source,/freeVoiceTime|useGuestTrialQuota|guestTrial\.(?:dailyTime|dailyReset|voiceExhausted|timeLeft)/);
 assert.match(my,/fetch\("\/api\/voice\/credits",\{credentials:"same-origin",cache:"no-store",signal:request.signal\}\)/);
 assert.match(my,/if\(!owner\)\{setBalance\(null\);return\}/);
 assert.match(my,/data.unit!=="seconds"\|\|typeof seconds!=="number"\|\|!Number.isSafeInteger\(seconds\)\|\|seconds<0/);
 assert.match(my,/if\(valid\(\)\)setBalance\(\{owner,seconds:null\}\)/);
 assert.match(my,/balance\?\.owner===session.user.id\?balance:null/);
 assert.match(my,/creditSeconds!==null\?formatPaidVoiceTime\(creditSeconds,i18n\.resolvedLanguage\|\|i18n\.language\):creditDetail/);
 assert.equal((my.match(/to="\/me\/voice-credits"/g)||[]).length,1);
 assert.match(my,/to="\/account#settings-gemini"/);
 assert.match(account,/signOut/);
 assert.match(wallet,/wallet.availableSeconds/);
});

test("account exhaustion matches home wording in all twelve supported locales",()=>{
 const locales=["de","en","es","fr","id","ja","ko","pt-BR","th","vi","zh-CN","zh-TW"];
 for(const code of locales){
  const common=JSON.parse(read(`web-spa/src/i18n/locales/${code}/common.json`));
  const home=JSON.parse(read(`web-spa/src/i18n/locales/${code}/home.json`));
  assert.equal(common.guestTrial.voiceExhausted,home.world.freeAllowance.voiceExhausted,code);
  assert.ok(common.guestTrial.voiceExhausted.trim(),code);
  assert.ok(common.guestTrial.dailyReset.trim(),code);
  assert.ok(common.auth.byokSetup.trim(),code);
 }
});

test("My Koolo opens read-only wallet detail and existing key settings on demand without exposing daily free time in the account row",()=>{
 const my=read("web-spa/src/pages/MyAccountGroups.tsx"),preview=read("web-spa/src/pages/VoiceBalancePreview.tsx");
 assert.match(my,/<button type="button" className="koolo-account-row" aria-haspopup="dialog" onClick=\{onOpen\}/);
 assert.match(my,/to="\/me\/voice-credits"[^>]*onOpen=\{\(\)=>\{setSession\(null\);setBalance\(null\);setSessionFailed\(false\);setDialog\("credits"\);setWalletRevision\(n=>n\+1\)\}\}/);
 assert.match(my,/to="\/account#settings-gemini"[^>]*onOpen=\{\(\)=>setDialog\("key"\)\}/);
 assert.match(my,/\{dialog&&<QuickDialog/);
 assert.match(my,/lazy\(\(\)=>import\("\.\/GeminiConnectionPanel"\)/);
 assert.match(my,/lazy\(\(\)=>import\("\.\/VoiceBalancePreview"\)/);
 assert.match(my,/<GeminiConnectionPanel section="key"\/>/);
 assert.match(preview,/config\?\.enabled&&config\.meteredVoice\?resolveGuestVoiceAccess\(config,session,false\)/);
 assert.match(preview,/typeof remaining==="number"/);
 assert.match(preview,/to="\/me\/voice-credits"/);
 assert.doesNotMatch(preview,/public-checkout|self_grant|method:"POST"/);
});
