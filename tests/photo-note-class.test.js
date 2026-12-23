const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=path=>fs.readFileSync(path,"utf8");

test("Learn photo-note entry keeps capture, note, prompts and review in one resumable two-step sheet",()=>{
 const learn=read("web-spa/src/pages/LearnSectionPage.tsx"),page=read("web-spa/src/pages/PhotoNoteClass.tsx"),css=read("web-spa/src/pages/photoNoteClass.css");
 assert.match(learn,/<PhotoNoteClass target=\{shownTarget\} native=\{shownNative\}/);
 assert.doesNotMatch(learn,/<CustomScenarioEntry/);
 assert.match(page,/capture="environment"/);
 assert.match(page,/accept="image\/\*" onChange/);
 assert.match(page,/setStep\(2\)/);
 assert.match(page,/setStep\(1\)/);
 assert.match(page,/sessionStorage\.setItem\(draftKey/);
 assert.match(page,/setOpen\(true\)/);
 assert.match(page,/saveShot\(\{owner,file:draft\.file/);
 assert.match(page,/changeNote\(owner/);
 assert.match(page,/stageHomePhoto\(draft\.file/);
 assert.match(page,/navigate\(CUSTOM_SCENARIO_PATH/);
 assert.match(page,/readPhotos\(owner,0\)/);
 assert.match(page,/listenOnce\(syncSpeechLocale\(native\)/);
 assert.match(css,/min-height:44px/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(page,/fetch\s*\(|geminiKey|trackUsageEvent/);
});

test("photo-note prompts and labels are complete localized strings in every configured locale",()=>{
 const locales=JSON.parse(read("config/ui-locales.json")).locales;
 for(const {code} of locales){
  const copy=JSON.parse(read(`web-spa/src/i18n/locales/${code}/photoNoteClass.json`));
  for(const key of ["entry","hint","title","stepLabel","takePhoto","album","noteLabel","placeholder","saveAndStudy","saveOnly","continue"])assert.ok(typeof copy[key]==="string"&&copy[key].trim(),code+"/"+key);
  assert.deepEqual(Object.keys(copy.prompts),["what","say","tell","buy","place","price"]);
  assert.ok(Object.values(copy.prompts).every(value=>typeof value==="string"&&value.trim()),code+"/prompts");
 }
});
