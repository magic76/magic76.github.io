const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");

// Serialize transactions, clone records, and accept new requests during success callbacks.
function setup(){
 const records=new Map(),storage=new Map(),transactions=[];
 let tail=Promise.resolve();
 const db={objectStoreNames:{contains:name=>records.has(name)},createObjectStore(name){records.set(name,new Map())},transaction(name,mode){
  const queue=[],trace={name,mode,operations:[]};transactions.push(trace);
  const tx={objectStore(){return {
   get:id=>request("get",()=>records.get(name).get(id)),
   getAll:()=>request("getAll",()=>[...records.get(name).values()]),
   put:value=>{assert.equal(mode,"readwrite");return request("put",()=>records.get(name).set(value.id,structuredClone(value))&&value.id)},
   delete:id=>{assert.equal(mode,"readwrite");return request("delete",()=>records.get(name).delete(id))}
  }}};
  let active=true;
  function request(operation,run){
   assert.ok(active,"transaction already completed");
   const req={};queue.push(()=>{trace.operations.push(operation);req.result=structuredClone(run());req.onsuccess?.()});return req;
  }
  tail=tail.then(()=>{while(queue.length)queue.shift()();active=false;tx.oncomplete?.()});
  return tx;
 }};
 let opened=false;
 const context=vm.createContext({indexedDB:{open(){const req={result:db};queueMicrotask(()=>{if(!opened){opened=true;req.onupgradeneeded?.()}req.onsuccess?.()});return req}},localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,String(value)),removeItem:key=>storage.delete(key)}});
 context.window=context;
 for(const file of ["features/shared/db.js","features/story/shelf/store.js"])vm.runInContext(read(file),context,{filename:file});
 return {store:context.CrewStoryStore,storage,transactions};
}
const lastKey="crew_story_last_book_id";
const draft=()=>({id:"story-1",title:"A",pages:[{text:"old"},{text:"old second"}],images:[{preview:"old image"}],currentPage:0,createdAt:"2026-01-01T00:00:00.000Z"});

test("stale reader updates only progress in one readwrite transaction",async()=>{
 const {store,transactions,storage}=setup();
 await store.save(draft());const snapshot=await store.get("story-1");
 await store.save({...snapshot,title:"B",pages:[{text:"new"},{text:"new second"}],images:[{preview:"new image"}],summary:"new summary",coverIndex:1});
 const latest=await store.get(snapshot.id);const start=transactions.length;
 await store.savePage(snapshot.id,1);
 assert.deepEqual(transactions.slice(start),[{name:"story_books",mode:"readwrite",operations:["get","put"]}]);
 const actual=await store.get(snapshot.id);
 assert.deepEqual({...actual,currentPage:latest.currentPage,updatedAt:latest.updatedAt},latest);
 assert.equal(actual.title,"B");assert.equal(actual.pages[0].text,"new");assert.equal(actual.currentPage,1);
 assert.ok(Date.parse(actual.updatedAt)>=Date.parse(latest.updatedAt));assert.equal(storage.get(lastKey),snapshot.id);
});

test("deleted book cannot be resurrected by a stale reader",async()=>{
 const {store,storage,transactions}=setup();await store.save(draft());const snapshot=await store.get("story-1");
 await store.remove(snapshot.id);const start=transactions.length;await store.savePage(snapshot.id,1);
 assert.deepEqual(transactions.slice(start),[{name:"story_books",mode:"readwrite",operations:["get"]}]);
 assert.equal(await store.get(snapshot.id),null);assert.equal((await store.list()).length,0);assert.equal(storage.has(lastKey),false);assert.equal(await store.last(),null);
});

test("built-in story is not persisted or selected as last book",async()=>{
 const {store,storage,transactions}=setup();await store.save(draft());const start=transactions.length;
 await store.savePage("builtin_dino",2);
 assert.deepEqual(transactions.slice(start),[{name:"story_books",mode:"readwrite",operations:["get"]}]);
 assert.equal(await store.get("builtin_dino"),null);assert.equal((await store.list()).length,1);assert.equal(storage.get(lastKey),"story-1");
 const player=read("web-spa/src/story/player/StoryPlayerView.tsx");
 assert.match(player,/useEffect\(\(\)=>\{if\(book\.sourceType!=="built-in"\)\{[^\n]*CrewStoryStore\?\.savePage\(book\.id,index\)/);
 assert.doesNotMatch(player,/CrewStoryStore\?\.save\(/);
});

test("whole-book save, list, get, last and remove retain their behavior",async()=>{
 const {store,storage}=setup();const original=draft();await store.save(original);
 assert.deepEqual(await store.get(original.id),original);assert.deepEqual(await store.last(),original);
 await store.save({id:original.id,title:"replacement",pages:[]});const replaced=await store.get(original.id);
 assert.equal(replaced.title,"replacement");assert.equal(replaced.images,undefined);assert.ok(replaced.createdAt);assert.equal((await store.list()).length,1);
 await store.save({id:"other",title:"Other"});await store.remove(original.id);assert.equal(storage.get(lastKey),"other");assert.equal((await store.last()).id,"other");
 await store.remove("other");assert.equal(await store.last(),null);assert.equal((await store.list()).length,0);
 assert.match(read("web-spa/src/story/EditorPage.tsx"),/CrewStoryStore!\.save\(/);
 assert.match(read("web-spa/src/story/CreatePage.tsx"),/CrewStoryStore!?\??\.save\(/);
 assert.equal((read("web-spa/src/story/PhysicalBookPage.tsx").match(/CrewStoryStore!\.save\(/g)||[]).length,2);
 assert.match(read("web-spa/src/lib/backup.ts"),/CrewStoryStore!\.save\(/);
});
