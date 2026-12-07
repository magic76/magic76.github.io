const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");

test("account ready allowance at 0:00 shows exhaustion and Gemini setup, not a start button",()=>{
 const account=read("web-spa/src/pages/AccountPage.tsx");
 assert.match(account,/state\.freeVoiceTime\?\.status==="ready"/);
 assert.match(account,/state\.freeVoiceTime\.availableSeconds===0\s*\?<p role="status">\{t\("guestTrial\.voiceExhausted"\)\}<\/p>\s*:<p role="status">/);
 assert.match(account,/state\.freeVoiceTime\.availableSeconds===0\s*\?<Link className="btn secondary small" to="\/account#settings-gemini">\{t\("auth\.byokSetup"\)\}<\/Link>/);
 assert.match(account,/:state\.freeVoiceTime\.availableSeconds>0&&<Link className="btn secondary small" to="\/learn">\{t\("guestTrial\.start"\)\}<\/Link>/);
 assert.match(account,/<p>\{t\("guestTrial\.dailyReset"\)\}<\/p>/);
 assert.equal((account.match(/guestTrial\.dailyReset/g)||[]).length,1);
 assert.match(account,/useTranslation\(\["common","voice"\]\)/);
});

test("account ready allowance above zero retains remaining time and /learn entry",()=>{
 const account=read("web-spa/src/pages/AccountPage.tsx");
 assert.match(account,/:<p role="status">\{t\("guestTrial\.timeLeft"\)\} · \{formatVoiceTime\(state\.freeVoiceTime\.availableSeconds\)\} \/ \{formatVoiceTime\(state\.freeVoiceTime\.dailySeconds\)\}<\/p>/);
 assert.match(account,/state\.freeVoiceTime\.availableSeconds>0&&<Link className="btn secondary small" to="\/learn">\{t\("guestTrial\.start"\)\}<\/Link>/);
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
