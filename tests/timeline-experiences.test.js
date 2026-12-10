const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const read=p=>fs.readFileSync(p,"utf8");
const main=require("../contracts/crew-timeline/v1.json").character;
const others=require("../contracts/crew-timeline/characters-v1.json").characters;
const v2=require("../contracts/crew-timeline/comparisons-v2.json");
const ages=[7,10,13,16,19,22,25,35,40,50,55,70];

test("compare catalog covers three people and all 12 ages without invented canon",()=>{
 assert.deepEqual(v2.ages,ages);
 assert.equal(v2.schemaVersion,2);
 const people={mira:main,ethan:others.ethan,hana:others.hana};
 for(const [id,character] of Object.entries(people)){
  const questions=v2.characters[id].questions;
  assert.equal(questions.length,3);
  for(const q of questions){
   assert.equal(Object.keys(q.answers).length,12);
   for(const age of ages){
    const stage=character.periods.find(p=>p.age===age);
    assert.ok(stage,id+" missing age "+age);
    const field=q.id==="voice"?"quote":q.id==="challenge"?"tension":"story";
    assert.equal(q.answers[age].zh,stage[field+"Zh"]);
    assert.equal(q.answers[age].en,stage[field==="quote"?"quoteEn":field]);
   }
  }
 }
});

test("retired Web Timeline preserves six redirect destinations and backup compatibility",()=>{
 const root="web-spa/src";
 const sources=fs.readdirSync(root,{recursive:true}).filter(p=>/\.(?:[cm]?[jt]s|tsx|jsx|css)$/.test(p));
 const texts=sources.map(file=>[file,read(root+"/"+file)]);
 const routes={"/timeline":"/explore","/timeline/compare":"/explore","/timeline/live":"/explore","/timeline/simulate":"/games","/timeline/observe":"/games","/timeline/observe/classic":"/games"};
 for(const [route,target] of Object.entries(routes)){
  const declarations=texts.flatMap(([,source])=>[...source.matchAll(/<Route\s+path="([^"]+)"\s+element=\{<Navigate\s+to="([^"]+)"\s+replace\s*\/>\}/g)]).filter(match=>match[1]===route);
  assert.equal(declarations.length,1,route);
  assert.equal(declarations[0][2],target,route);
 }
 assert.deepEqual(fs.readdirSync(root+"/timeline"),["portraitAssetPolicy.mjs"]);
 for(const [file,source] of texts){
  assert.doesNotMatch(source,/(?:Timeline(?:Page|ComparePage|LivePage|Portrait)|timeline(?:Characters|Echo|Voice|AgeInteraction|Experience)|(?:["'\x60])[^"'\x60\n]*\/timeline\/timeline(?:\.ts|\.css)?["'\x60])/,file);
  if(file!=="lib/backup.ts")assert.doesNotMatch(source,/crew_timeline_/,file);
 }
 const deploy=read("scripts/prepare-cloudflare.mjs");
 for(const target of ["/explore","/games"]){
  const paths=Object.keys(routes).filter(route=>routes[route]===target);
  const expression='...["","/en"].flatMap(prefix=>'+JSON.stringify(paths)+'.flatMap(route=>[prefix+route+" "+prefix+"'+target+'/ 301",prefix+route+"/ "+prefix+"'+target+'/ 301"]))';
  assert.ok(deploy.includes(expression),target+" static redirects (zh/en, both slash variants)");
 }
 assert.match(read(root+"/lib/backup.ts"),/function isBackupKey\(key:string\)\{[\s\S]*?return \/\^\([^\n]*\|crew_timeline_\)\/\.test\(key\);/);
});
