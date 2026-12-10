const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const contract=require("../contracts/crew-timeline/v1.json");
test("Timeline stays a third, distinct role with twelve chronological age stages",()=>{
 assert.equal(contract.roleKind,"timeline");
 assert.equal(contract.character.id,"mira");
 assert.deepEqual(contract.character.ages,[7,10,13,16,19,22,25,35,40,50,55,70]);
 assert.deepEqual(contract.character.periods.map(p=>p.age),contract.character.ages);
 assert.ok(contract.rules.isolation.includes("friend"));
});

test("all published age portraits are true WebP files and contract paths match",()=>{
 const path=require("node:path");
 for(const p of contract.character.portraits){
  const full=path.resolve(__dirname,"..",p.webPath);
  assert.ok(fs.existsSync(full), "Missing portrait: "+p.webPath);
  const data=fs.readFileSync(full);
  assert.ok(data.length>1000 && data.length<350_000, p.webPath+" unexpected file size");
  assert.equal(data.subarray(0,4).toString("ascii"),"RIFF");
  assert.equal(data.subarray(8,12).toString("ascii"),"WEBP");
 }
});

test("only approved independent stage photos can replace the published portraits",()=>{
 const model=contract.character;
 assert.deepEqual(model.fullBodyPhotoPlan.map(p=>p.age),model.ages);
 assert.equal(model.portraits.length,6,"Original portraits stay published until reviewed");
 assert.ok(model.fullBodyPhotoPlan.every(p=>["awaiting-approved-independent-photo","approved"].includes(p.status)));
 const newAges=[10,13,19,22,35,50];
 const oldFaces=new Set(model.portraits.map(p=>p.age));
 const path=require("node:path");
 for(const age of newAges){
  assert.equal(oldFaces.has(age),false,"Unexpected official headshot "+age);
  assert.equal(model.fullBodyPhotoPlan.find(p=>p.age===age)?.status,"approved");
  const file=path.resolve(__dirname,"../assets/timeline/fullbody/mira-"+age+".webp");
  assert.ok(fs.existsSync(file),"Missing source for age "+age+" avatar");
 }
});
