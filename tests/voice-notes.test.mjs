import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createServer} from "vite";
import {readNotes,changeNote} from "../web-spa/src/pages/voiceNoteStore.ts";

const note={id:"1",text:"這個零件公差太大，導致組裝困難。",createdAt:1734000000000,spoken:"zh-TW",target:"en-US"};
const values=new Map();
globalThis.localStorage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
test.beforeEach(()=>values.clear());

test("retry, reload, edit and deletion preserve member scope, languages and original time",()=>{
 changeNote("a",note);
 changeNote("a",note);
 assert.deepEqual(readNotes("a"),[note]);
 assert.deepEqual(readNotes("b"),[]);
 assert.throws(()=>readNotes(""));
 changeNote("a",{...note,text:"修訂",createdAt:1});
 assert.deepEqual(readNotes("a"),[{...note,text:"修訂"}]);
 changeNote("a",note,true);
 assert.deepEqual(readNotes("a"),[]);
});

test("failed writes are retryable, corrupted records never get replaced",t=>{
 const write=t.mock.method(localStorage,"setItem",()=>{throw Error("quota")});
 assert.throws(()=>changeNote("a",note),/quota/);
 write.mock.restore();
 assert.deepEqual(changeNote("a",note),[note]);
 const [key]=values.keys();
 values.set(key,"[{}]");
 assert.throws(()=>changeNote("a",note));
 assert.equal(values.get(key),"[{}]");
});

test("browser dictation saves a single final result and retains partial text on error",async()=>{
 const server=await createServer({configFile:false,server:{middlewareMode:true},appType:"custom",logLevel:"silent"});
 try{
  const {listenOnce,syncSpeechLocale}=await server.ssrLoadModule("/web-spa/src/teacher/syncTeachingSpeech.ts");
  let mic,partial="",failure="";
  globalThis.window={webkitSpeechRecognition:class{start(){mic=this}abort(){}}};
  const start=lang=>listenOnce(syncSpeechLocale(lang),{partial:text=>{partial=text},done:text=>changeNote("a",{...note,text}),error:reason=>{failure=reason}});
  start("zh-TW");
  assert.equal(mic.lang,"zh-TW");
  mic.onresult({results:[{isFinal:false,0:{transcript:"這個零件"}}]});
  mic.onerror({error:"network"});
  assert.equal(partial,"這個零件");
  assert.deepEqual(readNotes("a"),[]);
  start("英文");
  assert.equal(mic.lang,"en-US");
  mic.onerror({error:"not-allowed"});
  assert.equal(failure,"not-allowed");
  start("zh-TW");
  mic.onresult({results:[{isFinal:true,0:{transcript:note.text}}]});
  const end=mic.onend;
  end();end();
  assert.deepEqual(readNotes("a"),[note]);
  start("zh-TW").abort();
  assert.equal(mic.onresult,null);
 }finally{await server.close();delete globalThis.window}
});

test("notes are lazy and independent of call, quota and audio storage APIs",()=>{
 const read=name=>readFileSync(new URL("../web-spa/src/pages/"+name,import.meta.url),"utf8");
 assert.match(read("LearnSectionPage.tsx"),/lazy\(\(\)=>import\("\.\/VoiceNotes"\)/);
 const ui=read("VoiceNotes.tsx");
 assert.match(ui,/getAssessmentMemberId\(\)!==owner/);
 assert.match(ui,/listenOnce\(spoken/);
 assert.doesNotMatch(ui+read("voiceNoteStore.ts"),/useLiveSession|teacher\/live|MediaRecorder|fetch\(|WebSocket|[qQ]uota|[pP]aid/);
});
