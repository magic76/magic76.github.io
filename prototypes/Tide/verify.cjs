const assert = require('node:assert/strict');
const {lines} = require('./Assets/Resources/Story.json');
const seen = new Set();
function walk(i, path) {
  if (i === 10) return assert.equal(path.at(-1), 8);
  if (!i && path.length) return assert.ok([8,9].includes(path.at(-1)));
  assert.ok(!path.includes(i) && path.length < 10);
  seen.add(i);
  const line = lines[i];
  for (const key of ['line','hint','a','b']) assert.ok(line[key].trim());
  for (const next of [line.x,line.y]) walk(next,[...path,i]);
}
walk(0,[]);
assert.equal(seen.size,lines.length);
console.log('Verified',seen.size,'dialogue states');
const {parts} = require('./Assets/Resources/Cafe.json');
const groups = new Set(['room','mia','head','eyes','mouth','cup']);
for (const part of parts) {
  assert(groups.has(part.group));
  assert(['tube','box','ball'].includes(part.kind));
  assert([part.x,part.y,part.z,part.r].every(Number.isFinite));
  assert([part.w,part.h,part.d].every(v=>Number.isFinite(v)&&v>0));
  assert.match(part.c,/^([a-f0-9]{6}|bay|glow)$/);
}
for(const group of groups) assert(parts.some(p=>p.group===group));
assert.equal(parts.filter(p=>p.group==='cup'&&p.c==='fff1cf'&&p.kind==='ball').length,4);
assert.equal(parts.filter(p=>p.c==='bay').length,1);
console.log('Validated',parts.length,'3D parts');
const fs = require('node:fs');
const path = require('node:path');
const web = path.resolve(__dirname,'../../web-spa/public/tide');
if(fs.existsSync(web)) {
 for(const file of ['Cafe.json','Sea.jpg']) {
  const original = fs.readFileSync(path.join(__dirname,'Assets/Resources',file));
  assert(original.equals(fs.readFileSync(path.join(web,file))),file+' differs between renderers');
 }
 const html = fs.readFileSync(path.join(web,'index.html'),'utf8');
 assert.match(html,/noindex/);
 assert.match(html,/start\.js\?v=[a-z0-9_-]+/i);
 const loader=fs.readFileSync(path.join(web,'start.js'),'utf8');
 const room=fs.readFileSync(path.join(web,'room.js'),'utf8');
 assert.match(loader,/room\.js.*import\.meta\.url/);
 assert.match(room,/mia\.js.*revision/);
 assert.match(room,/cpu\.js.*revision/);
 assert.doesNotMatch(room,/createBarista|barista\.js/);
 assert.match(room,/createMia\(scene,!gpu\)/);
 for(const file of ['start.js','three.js','LICENSE.txt','cpu.js','room.js','barista.js','mia.js']) assert(fs.statSync(path.join(web,file)).size>0);
}
const readText = file => fs.readFileSync(path.join(__dirname,file),'utf8');
const settings = readText('ProjectSettings/EditorBuildSettings.asset');
const sceneGuid = readText('Assets/Tide.unity.meta').match(/^guid: ([a-f0-9]{32})$/m)?.[1];
assert.ok(sceneGuid);
assert.ok(settings.replaceAll('\r','').includes('m_Scenes:\n  - enabled: 1\n    path: Assets/Tide.unity\n    guid: '+sceneGuid));
assert.match(readText('Assets/Tide.unity'),/m_TagString: MainCamera/);
assert.match(readText('Assets/TideCafe.cs'),/RuntimeInitializeLoadType.AfterSceneLoad/);
