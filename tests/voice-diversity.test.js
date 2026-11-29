const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");

test("Live catalog contains thirty official voice names and safe legacy mappings",()=>{
 const s=read("web-spa/src/live/voiceIdentity.ts");
 const catalog=s.match(/export const LIVE_VOICES=\[([\s\S]*?)\] as const;/);
 assert.ok(catalog);
 const voices=[...catalog[1].matchAll(/"([A-Za-z]+)"/g)].map(x=>x[1]);
 assert.equal(voices.length,30);
 assert.equal(new Set(voices).size,30);
 for(const id of ["Leda","Achernar","Zephyr","Orus","Vindemiatrix","Laomedeia"])assert.ok(voices.includes(id));
 assert.match(s,/return LIVE_VOICES\.find/);
 assert.match(s,/VOICE_ALIASES\[id\]\|\|"Kore"/);
});

test("all 32 friends and teachers have unique supported voices within their group",()=>{
 const f=read("web-spa/src/friends/friendProfiles.ts"),t=read("web-spa/src/teacher/teacherProfiles.ts");
 const catalog=read("web-spa/src/live/voiceIdentity.ts");
 const names=[...catalog.match(/export const LIVE_VOICES=\[([\s\S]*?)\] as const;/)[1].matchAll(/"([A-Za-z]+)"/g)].map(m=>m[1]);
 const friends=[...f.matchAll(/"id":"[a-z]+"[^\n]*?"voice":"([A-Za-z]+)"/g)].map(m=>m[1]);
 const teachers=[...t.matchAll(/\{id:"[a-z]+"[^\n]*?recommendedVoice:"([A-Za-z]+)"/g)].map(m=>m[1]);
 assert.equal(friends.length,16);
 assert.equal(teachers.length,16);
 assert.equal(new Set(friends).size,16);
 assert.equal(new Set(teachers).size,16);
 for(const voice of [...friends,...teachers])assert.ok(names.includes(voice),"invalid "+voice);
 assert.match(f,/"id":"zoe"[^\n]*?"voice":"Leda"/);
 assert.match(f,/"id":"bella"[^\n]*?"voice":"Laomedeia"/);
 assert.match(f,/"id":"yuna"[^\n]*?"voice":"Achernar"/);
});

test("Live and audition select normalized speaker without changing tutoring or memory",()=>{
 const f=read("web-spa/src/friends/FriendLiveConversation.tsx");
 const t=read("web-spa/src/teacher/LivePage.tsx");
 const preview=read("web-spa/src/teacher/teacherVoicePreview.ts");
 const prompt=read("web-spa/src/live/voiceIdentity.ts");
 assert.match(f,/normalizeLiveVoice\(friend\.voice\)/);
 assert.match(t,/normalizeLiveVoice\(s\.voice\)/);
 assert.match(preview,/normalizeLiveVoice\(opts\?\.voice\|\|profile\.recommendedVoice\)/);
 assert.match(prompt,/accent must never change the language/);
 assert.match(prompt,/english&&voiceAccent!==/);
});

test("all teacher recommended voice labels agree with the canonical roster and speaker gender",()=>{
 // Mirrors Android TeacherProfile and VoicePersonaDialog's speaker catalog.
 // These are fictional character defaults, not restrictions on user-selected voices.
 const expected={
  emma:["Sulafat","女"],alex:["Sadachbia","男"],james:["Algieba","男"],mia:["Leda","女"],
  sophie:["Gacrux","女"],lina:["Callirrhoe","女"],oliver:["Orus","男"],victor:["Fenrir","男"],
  aria:["Pulcherrima","女"],ruby:["Despina","女"],leo:["Puck","男"],nora:["Erinome","女"],
  kai:["Achird","男"],olivia:["Zephyr","女"],ethan:["Charon","男"],chloe:["Autonoe","女"]
 };
 const source=read("web-spa/src/teacher/teacherProfiles.ts");
 const rows=[...source.matchAll(/\{id:"([a-z]+)"[^\n]*?recommendedVoice:"([A-Za-z]+)"[^\n]*?voiceLabel:"([^"]+)"/g)];
 assert.equal(rows.length,Object.keys(expected).length);
 assert.deepEqual(rows.map(row=>row[1]).sort(),Object.keys(expected).sort());
 for(const [,id,voice,label] of rows){
  const [expectedVoice,gender]=expected[id];
  assert.equal(voice,expectedVoice,id+" recommended voice");
  assert.ok(label.endsWith(gender+"聲"),id+" label "+label+" disagrees with "+voice);
  assert.ok(label.length>2,id+" missing voice style");
 }
});
