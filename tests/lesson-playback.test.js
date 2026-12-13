const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {stripTypeScriptTypes}=require("node:module");
const read=file=>fs.readFileSync("web-spa/src/teacher/"+file,"utf8");
function load(){
 const state=[],refs=[],calls=[],effects=[];let cleanup,stops=0,si=0,ri=0,mounted=false,unmounted=false,writesAfterUnmount=0;
 const code=stripTypeScriptTypes(read("useLessonPlayback.ts").replace(/^import .*;$/gm,"").replace("export function","function"),{mode:"strip"});
 const useLessonPlayback=vm.runInNewContext(code+";useLessonPlayback",{
  useState(initial){const i=si++;if(!(i in state))state[i]=initial;return [state[i],value=>{if(unmounted)writesAfterUnmount++;state[i]=value}]},
  useRef(initial){const i=ri++;return refs[i]??(refs[i]={current:initial})},
  useEffect(fn){if(!mounted)effects.push(fn)},
  stopLearningSpeech(){stops++}
 });
 function speak(text,slow){return new Promise((resolve,reject)=>calls.push({text,slow,resolve,reject}))}
 // Mount the actual hook inside a test component; the VM provides the minimal
 // React state/ref/effect lifecycle, just as the other hook lifecycle tests do.
 function PlaybackHarness(){return useLessonPlayback(speak)}
 function render(){
  assert.equal(unmounted,false,"cannot render an unmounted harness");
  si=ri=0;
  const value=PlaybackHarness();
  if(!mounted){mounted=true;for(const effect of effects)cleanup=effect()}
  return value;
 }
 function unmount(){assert.equal(mounted,true);assert.equal(unmounted,false);unmounted=true;cleanup?.()}
 return {render,calls,stops:()=>stops,unmount,writesAfterUnmount:()=>writesAfterUnmount};
}
test("lesson playback selects exactly one item, switches speed or row and ignores stale completions",async()=>{
 const h=load(),first=h.render().toggle("kana-0","あ");
 assert.equal(h.render().activeId,"kana-0");
 const second=h.render().toggle("example-0","すし");
 assert.equal(h.render().activeId,"example-0");
 h.calls[0].reject(Error("old failure"));await first;
 assert.equal(h.render().activeId,"example-0");assert.equal(h.render().error,false);
 const third=h.render().toggle("slow-0","你好",true);
 h.calls[1].resolve();await second;
 assert.equal(h.render().activeId,"slow-0");assert.equal(h.calls[2].slow,true);
 assert.deepEqual(h.calls.map(({text,slow})=>[text,slow]),[["あ",false],["すし",false],["你好",true]]);
 h.calls[2].resolve();await third;assert.equal(h.render().activeId,null);
});
test("same item stops, failed playback resets, unmount cancels owned speech only",async()=>{
 const h=load(),first=h.render().toggle("normal-0","你好");
 await h.render().toggle("normal-0","你好");
 assert.equal(h.stops(),1);assert.equal(h.render().activeId,null);
 h.calls[0].resolve();await first;
 const bad=h.render().toggle("normal-1","谢谢");h.calls[1].reject(Error("TTS"));await bad;
 assert.equal(h.render().error,true);assert.equal(h.render().activeId,null);
 const pending=h.render().toggle("normal-2","再见");assert.equal(h.render().error,false);
 h.unmount();assert.equal(h.stops(),2);h.calls[2].resolve();await pending;
 assert.equal(h.writesAfterUnmount(),0,"late completion must not update an unmounted lesson");
 const idle=load();idle.render();idle.unmount();assert.equal(idle.stops(),0);
});
test("Japanese kana and examples plus Chinese normal and slow controls have independent IDs and no global disable",()=>{
 const ja=read("JapaneseLessonsPage.tsx"),zh=read("ChineseLessonsPage.tsx"),button=read("LessonSpeechButton.tsx");
 assert.ok(ja.includes('play("kana-"+index,row)'));assert.ok(ja.includes('play("example-"+index,jp,firstStep&&index===0)'));
 assert.ok(ja.includes("active={activeId===id}"));
 for(const speed of ["normal","slow"])assert.ok(zh.includes('active={activeId==="'+speed+'-"+index}'));
 assert.doesNotMatch(ja+zh,/disabled=\{playing\}/);
 assert.ok(button.includes("aria-pressed={active}"));assert.ok(button.includes("onClick={onClick}"));
});

test("Japanese self-study separates example playback and AI practice with wrapping 44px controls",()=>{
 const page=read("JapaneseLessonsPage.tsx"),css=read("learningFlow.css");
 assert.match(page,/crew-topic-material crew-japanese-study/);
 assert.match(page,/className="actions crew-japanese-study-actions"/);
 assert.match(page,/state=\{\{phrase:jp,language:"ja"\}\}/);
 assert.match(css,/\.crew-japanese-study \.crew-japanese-study-actions\{display:flex;flex-wrap:wrap;[^}]*gap:8px/);
 assert.match(css,/\.crew-japanese-study \.crew-japanese-study-actions>\.btn\{[^}]*min-height:44px/);
});
