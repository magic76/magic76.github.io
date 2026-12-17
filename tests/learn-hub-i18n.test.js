const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8"),json=p=>JSON.parse(read(p));
test("Every enabled UI locale provides all learning hub and teacher card translations",()=>{
 const {locales}=json("config/ui-locales.json"),prefix="web-spa/src/i18n/locales/";
 const en=json(prefix+"en/teacher.json").hub;
 const required=["ai","speaking","speakingDesc","games","gamesDesc","materials","myLearning","words","wordsDesc","wordBuilding","wordBuildingDesc","gradedReading","scenarios","scenariosDesc","level","levelDesc","saved","due","count","chinesePinyin","chineseDaily","chineseGrammar","chineseTravel","chineseVocab","chineseReading","japaneseKana","japaneseGrammar","japaneseTravel","japaneseDaily","japaneseVocab","japaneseReading","englishGrammar","englishWriting","pronunciationShort","textbookShort"];
 const ids=[...read("web-spa/src/teacher/teacherProfiles.ts").matchAll(/\{id:"([^"]+)",name:"[^"]+"/g)].map(m=>m[1]);
 assert.equal(ids.length,16);
 for(const {code} of locales){
  const hub=json(prefix+code+"/teacher.json").hub;
  assert.ok(hub,code);
  for(const key of required){assert.equal(typeof hub[key],"string",code+" "+key);assert.ok(hub[key].trim(),code+" "+key);if(code!=="en")assert.notEqual(hub[key],en[key],code+" "+key);}
  for(const id of ids){assert.ok(hub.profile[id]?.trim(),code+" "+id);if(code!=="en")assert.notEqual(hub.profile[id],en.profile[id],code+" "+id);}
  for(const key of ["due","count"])assert.match(hub[key],/\{\{count\}\}/,code+" "+key);
  const nav=json(prefix+code+"/common.json").nav;for(const key of ["teacher","story","fortune"])assert.ok(nav[key]?.trim(),code+" "+key);
 }
 const ko=json(prefix+"ko/teacher.json").hub;
 assert.equal(ko.ai,"AI와 함께 학습하기");assert.equal(ko.profile.olivia,"문화와 예술 선생님");
});
test("Learning hub UI copy goes through i18n instead of locale ternaries",()=>{
 const hub=read("web-spa/src/pages/LearnHubExtras.tsx"),section=read("web-spa/src/pages/LearnSectionPage.tsx"),card=read("web-spa/src/teacher/CurrentTeacherCard.tsx"),chrome=read("web-spa/src/components/AppChrome.tsx");
 assert.doesNotMatch(hub,/locale\.startsWith|\bzh\?|\bja\?|topic\.(zh|ja|cn|en)\b/);
 assert.match(hub,/tTeacher\("hub\.ai"\)/);
 assert.doesNotMatch(hub,/hub\.emperor(?:Desc)?/);
 assert.match(hub,/tTeacher\("hub\.count",\{count:topic.count\}\)/);
 assert.match(section,/lazy\(\(\)=>import\("\.\/LearnHubDialog"\)\)/);
 assert.match(read("web-spa/src/pages/LearnHubDialog.tsx"),/t\("hub\.words"\)/);
 assert.match(card,/t\("hub\.profile\."\+teacher\.id\)/);
 assert.match(chrome,/t\("nav\."\+product\)/);
});
