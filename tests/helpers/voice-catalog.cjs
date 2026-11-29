const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,"..","..");
const readVoice=lang=>JSON.parse(fs.readFileSync(path.join(root,"web-spa/src/i18n/locales",lang,"voice.json"),"utf8"));
const baseline=readVoice("en");
// Keep the existing quota and reply semantics mandatory without pinning the total
// number of keys. New translated features may legitimately extend the catalog.
const requiredGuest=["verifyRequired","micFallbackNotice","verifyFailed","sessionExpired","dailyLimit","tooFast","capacity","memberUpgrade","backend","network","badRequest","retry","restart","restartHint","backendNext","useKey","nextDayHint","applyKey","keyApplyNote","verifyAgain","checkingHuman","interactionHint","connecting","sending","challengeTimeout","challengeUnavailable"];
const tokens=value=>[...value.matchAll(/\{\{\s*([^{}]*?)\s*\}\}/g)].map(m=>m[1]).sort();
function assertVoiceGroup(actual,reference,required,label){
 assert.ok(actual&&typeof actual==="object"&&!Array.isArray(actual),label);
 for(const key of required)assert.ok(Object.hasOwn(reference,key),label+" missing required English key "+key);
 assert.deepEqual(Object.keys(actual).sort(),Object.keys(reference).sort(),label+" keys");
 for(const [key,value] of Object.entries(actual)){
  assert.ok(typeof value==="string"&&value.trim(),label+"."+key);
  assert.deepEqual(tokens(value),tokens(reference[key]),label+"."+key+" interpolation");
 }
}
function assertVoiceQuotaAndReplies(voice,locale){
 assertVoiceGroup(voice.guestText,baseline.guestText,requiredGuest,locale+".guestText");
 assertVoiceGroup(voice.textChat.followUps,baseline.textChat.followUps,["more","why","change"],locale+".followUps");
}
module.exports={assertVoiceQuotaAndReplies};
