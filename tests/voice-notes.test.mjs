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
 const learn=read("LearnSectionPage.tsx");
 assert.doesNotMatch(learn,/VoiceNotes|lesson:voiceNotes\.(?:photo|title)/);
 assert.match(read("HomeNoteDialog.tsx"),/<VoiceNotes/);
 const ui=read("VoiceNotes.tsx");
 assert.match(ui,/getAssessmentMemberId\(\)!==owner/);
 assert.match(ui,/listenOnce\(spoken/);
 assert.doesNotMatch(ui+read("voiceNoteStore.ts"),/useLiveSession|teacher\/live|MediaRecorder|fetch\(|WebSocket|[qQ]uota|[pP]aid/);
});

test("photo notes retain only prepared JPEGs and require the same member to study or delete",async()=>{
 const {stripTypeScriptTypes}=await import("node:module");
 const code=readFileSync(new URL("../web-spa/src/pages/photoNoteMedia.ts",import.meta.url),"utf8");
 const records=new Map();
 let member="a:b";
 const db={put:(store,row)=>{assert.equal(store,"media");records.set(row.id,row)},remove:(_,id)=>records.delete(id)};
 const app={CrewDB:db,CrewLiveUI:{prepareImage:async()=>({preview:"data:image/jpeg;base64,YQ=="})}};
 const {saveShot,deletePhoto,photoFile,isPhotoNoteId,preparePhotoRemoval}=Function("window","getAssessmentMemberId","ensureLive",stripTypeScriptTypes(code.replace(/^import .*$/gm,"").replace(/^export /gm,""))+";return {saveShot,deletePhoto,photoFile,isPhotoNoteId,preparePhotoRemoval}")(app,()=>member,()=>{});
 const shot={owner:member,token:"x",time:123,file:new File(["private"],"original.jpg")};
 const id=await saveShot(shot);await saveShot(shot);
 assert.equal(records.size,1);
 assert.equal(isPhotoNoteId(member,id),true);
 assert.equal(isPhotoNoteId("a",id),false);
 changeNote(member,{...note,id});changeNote(member,{...note,id,text:"照片註記"});
 assert.equal(records.size,1);
 assert.deepEqual(readNotes(member),[{...note,id,text:"照片註記"}]);
 assert.deepEqual(readNotes("a"),[]);
 changeNote(member,{...note,id},true);
 assert.equal(records.size,1);
 const photo=records.get(id);
 assert.deepEqual(Object.keys(photo).sort(),["id","preview"]);
 assert.equal(await photoFile(member,photo).text(),"a");
 member="a";
 assert.throws(()=>photoFile(member,photo));
 await assert.rejects(deletePhoto(member,id));
 await assert.rejects(saveShot(shot));
 member=shot.owner;
 app.CrewLiveUI.prepareImage=async()=>{member="b";return {preview:"data:image/jpeg;base64,Yg=="}};
 await assert.rejects(saveShot(shot));
 assert.equal(records.get(id),photo);
 member=shot.owner;
 await deletePhoto(member,id);assert.equal(records.size,0);
 records.set(id,photo);
 const commit=preparePhotoRemoval(member,id);
 assert.equal(records.size,1);
 member="b";
 const other="learn-photo:b:123";
 records.set(other,{id:other});
 assert.throws(()=>preparePhotoRemoval(shot.owner,id));
 assert.throws(()=>preparePhotoRemoval(member,id));
 await commit();
 assert.deepEqual([...records.keys()],[other]);
});

test("note microphones use the button foreground and capture actions get their own row",()=>{
 const read=name=>readFileSync(new URL("../web-spa/src/pages/"+name,import.meta.url),"utf8");
 assert.match(read("VoiceNotes.tsx"),/import "\.\/voiceNotes.css"/);
 assert.match(read("voiceNotes.css"),/\.voice-notes \.note-capture svg\{[^}]*width:19px;height:19px;fill:none;stroke:currentColor/);
 assert.match(read("learnHub.css"),/\.crew-learn-notes-trigger svg\{[^}]*fill:none;stroke:currentColor/);
 assert.doesNotMatch(read("learnHub.css"),/\.voice-notes-actions \.btn svg/);
 assert.match(read("VoiceNotes.tsx"),/className="voice-notes-actions note-capture"/);
 const css=read("voiceNotes.css");
 assert.match(css,/\.note-language\{[^}]*flex:1 0 100%/);
 assert.match(read("VoiceNotes.tsx"),/<label className="note-language">\s*<small>\{t\("lesson:voiceNotes.language"\)\}<\/small>\s*<select[\s\S]*?<\/select>\s*<\/label>/);
 const zh=JSON.parse(readFileSync(new URL("../web-spa/src/i18n/locales/zh-TW/lesson.json",import.meta.url),"utf8"));
 assert.equal(zh.voiceNotes.language,"口述語言");
 assert.match(css,/\.note-capture \.btn\{[^}]*flex:1 0 max-content/);
});

test("homepage practice stages only an explicitly selected note for its own signed-in member",async()=>{
 const {stageHomeNote,readHomeNote,homeNoteOpening}=await import("../web-spa/src/pages/homeNotePractice.ts");
 const sentence='這杯可以去冰嗎？ "example"';
 const id=stageHomeNote("member-a"," "+sentence+" ");
 assert.equal(readHomeNote(id,null),"");
 assert.equal(readHomeNote(id,"member-b"),"");
 assert.equal(readHomeNote("unknown","member-a"),"");
 assert.equal(readHomeNote(id,"member-a"),sentence);
 assert.ok(homeNoteOpening(sentence).includes(JSON.stringify(sentence)));
 const next=stageHomeNote("member-a","x".repeat(800));
 assert.equal(readHomeNote(id,"member-a"),"");
 assert.equal(readHomeNote(next,"member-a").length,600);
});

test("the public homepage lazily opens the shared photo-note lesson flow",()=>{
 const read=name=>readFileSync(new URL("../web-spa/src/pages/"+name,import.meta.url),"utf8");
 const portal=read("VoicePortalPage.tsx");
 assert.match(portal,/const HomePhotoNote=lazy\(\(\)=>import\("\.\/PhotoNoteClass"\)/);
 assert.match(portal,/captureMounted&&<Suspense fallback=\{null\}><HomePhotoNote/);
 assert.match(portal,/className="vp-home-orb"/);
 assert.match(portal,/\/teacher\/live\?intent=continue/);
 assert.match(portal,/startVoice:true/);
 assert.doesNotMatch(portal,/HomeNoteEntry/);
 const home=read("HomeNoteEntry.tsx");
 assert.match(home,/lazy\(\(\)=>import\("\.\/HomeNoteDialog"\)\)/);
 assert.match(read("HomeNoteDialog.tsx"),/<VoiceNotes/);
 assert.match(home,/confirmVoiceStart:true/);
 assert.doesNotMatch(home,/localStorage\.setItem|URLSearchParams\(.*text/);
});

test("studying a photo note hands the teacher its matching caption in the same image turn",async()=>{
 const {stageHomePhoto,readHomePhoto,clearHomePhoto,withPhotoNote}=await import("../web-spa/src/pages/homePhotoHandoff.ts");
 const image=new File(["image"],"note.jpg",{type:"image/jpeg"});
 const sentence='這杯可以「去冰」嗎？\n"Can I get it without ice?"';
 const id=stageHomePhoto(image,{owner:"member-a",text:sentence});
 assert.equal(readHomePhoto(id,true,"member-b"),null);
 assert.equal(readHomePhoto(id,true),null);
 assert.equal(readHomePhoto(id,false,"member-a"),null);
 const selection=readHomePhoto(id,true,"member-a");
 assert.equal(selection.file,image);
 const prompt="Help the learner in English.";
 assert.equal(JSON.parse(withPhotoNote(prompt,selection.note.text).split(" Note: ")[1]),sentence);
 assert.equal(withPhotoNote(prompt,undefined),prompt);
 clearHomePhoto(id);
 assert.equal(readHomePhoto(id,true,"member-a"),null);
 const plain=stageHomePhoto(image);
 assert.equal(readHomePhoto(plain,true).note,undefined);
 const source=path=>readFileSync(new URL("../web-spa/src/"+path,import.meta.url),"utf8");
 assert.match(source("pages/PhotoNotes.tsx"),/study\(photo,caption\)/);
 assert.match(source("friends/FriendHomePhoto.tsx"),/send\(file,withPhotoNote\(prompt,note\?\.text\),"opening"\)/);
 assert.match(source("friends/FriendHomePhoto.tsx"),/setSelection\(\{file:next\}\)/);
});

 test("wall caption editing preserves photo identity and existing note metadata",()=>{
 const id="learn-photo:a:1734000000000:token";
 const caption={...note,id};
 changeNote("a",caption);
 changeNote("a",{...caption,text:"updated",createdAt:1,spoken:"en-US"});
 assert.deepEqual(readNotes("a"),[{...caption,text:"updated"}]);
 changeNote("a",caption,true);
 assert.deepEqual(readNotes("a"),[]);
 changeNote("a",{...caption,text:"new caption"});
 assert.deepEqual(readNotes("a"),[{...caption,text:"new caption"}]);
 assert.deepEqual(readNotes("b"),[]);
 const wall=readFileSync(new URL("../web-spa/src/pages/LearnCollectionWall.tsx",import.meta.url),"utf8");
 assert.match(wall,/editing\?editCaption\(photo,note\):setPreview\(photo.id\)/);
 assert.match(wall,/caption.owner!==owner\|\|getAssessmentMemberId\(\)!==owner/);
 assert.match(wall,/changeNote\(owner,\{\.\.\.note,text:caption.text\},!caption.text.trim\(\)\)/);
 });

test("wall caption editor loads its translation catalog and does not autofocus the keyboard",()=>{
 const wall=readFileSync(new URL("../web-spa/src/pages/LearnCollectionWall.tsx",import.meta.url),"utf8");
 assert.match(wall,/lessonReady=useRouteNamespace\("lesson"\)/);
 assert.match(wall,/if\(!ready\|\|!lessonReady\)return/);
 assert.match(wall,/autoFocus className="learn-caption-close"/);
 assert.match(wall,/className="learn-photo-preview learn-caption-editor"/);
});
