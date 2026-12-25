const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");

function fixture(){
 const source=["prescription","firstSentenceData"].map(file=>
  stripTypeScriptTypes(readFileSync("web-spa/src/pages/"+file+".ts","utf8"))
   .replace(/^import .*$/gm,"").replace(/\bexport /g,"")
 ).join("\n");
 const storage=()=>{
  const m=new Map();
  return {getItem:key=>m.get(key)??null,setItem:(key,value)=>m.set(key,value),removeItem:key=>m.delete(key)};
 };
 const localStorage=storage(),sessionStorage=storage();
 const api=new Function("window","localStorage","sessionStorage","personalMemoryEnabled",
  source+"\nreturn {choices,sentences,copyFor,scenario,readPrescription,savePrescription,clearPrescription};");
 const memory={enabled:true};
 return {...api({localStorage,sessionStorage},localStorage,sessionStorage,()=>memory.enabled),localStorage,sessionStorage,memory};
}
const record={v:1,source:"questionnaire",scene:"order",state:"blocked",topic:"food",style:"repeat",updatedAt:123,firstSentence:"Could I get this without onions, please?"};
test("prescriptions respect memory consent, reject tampering and clear both stores",()=>{
 const f=fixture(),key="koolo_prescription_v1";
 f.savePrescription(record);
 assert.deepEqual(f.readPrescription(),record);
 assert.equal(f.sessionStorage.getItem(key),null);
 for(const bad of ["{",...[{v:2},{topic:"unknown"},{style:null},{life:3},{firstSentence:"custom"},{updatedAt:0}].map(x=>JSON.stringify({...record,...x}))]){
  f.localStorage.setItem(key,bad);
  assert.equal(f.readPrescription(),null);
 }
 f.memory.enabled=false;
 f.savePrescription(record);
 assert.equal(f.localStorage.getItem(key),null);
 assert.deepEqual(f.readPrescription(),record);
 f.clearPrescription();
 assert.equal(f.readPrescription(),null);
});
test("all 192 combinations have matching replies, labels and bounded scenarios in both languages",()=>{
 const {choices,sentences,scenario,copyFor}=fixture();
 for(const zh of [true,false]){
  const copy=copyFor(zh);
  choices.forEach((row,i)=>row.forEach((_,j)=>{
   assert.ok(copy.options[i][j].every(Boolean)&&copy.replies[i][j]&&copy.chips[i][j]);
  }));
  for(const [i,scene] of choices[0].entries())for(const state of choices[1])
   for(const topic of choices[2])for(const style of choices[3]){
    const script=scenario({...record,scene,state,topic,style,firstSentence:sentences[i]},zh);
    assert.ok(script.includes(sentences[i])&&!script.includes("undefined")&&script.length<=500);
   }
 }
});
