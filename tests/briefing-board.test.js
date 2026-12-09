import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";

// Execute the production modules with only Vite's base URL and browser APIs stubbed.
function load(name,bindings,exports){
 const source=readFileSync(new URL(`../web-spa/src/briefing/${name}.ts`,import.meta.url),"utf8");
 const js=stripTypeScriptTypes(source).replace(/^import .*;$/gm,"").replace(/^export /gm,"").replaceAll("import.meta.env.BASE_URL",'"/"');
 return new Function(...Object.keys(bindings),`${js}\nreturn {${exports.join(",")}};`)(...Object.values(bindings));
}
const days=Array.from({length:55},(_,i)=>new Date(Date.UTC(2026,11,7-i)).toISOString().slice(0,10));
const id=date=>`article-${date}`;
const item=date=>({id:id(date),title:date,summary:"Summary",publishedAt:date,topic:"AI",projects:[],sources:[],actions:[],score:1,relevance:""});
function fixture(reviews={},failed=[]){
 const key="crew_briefing_review_v1",values=new Map([[key,JSON.stringify(reviews)]]),requests=[];
 const localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const fetch=async url=>{
  const name=url.split("/").at(-1).replace(/\.json$/,"");requests.push(name);
  return {ok:!failed.includes(name),status:failed.includes(name)?503:200,json:async()=>name==="index"?{days}:{date:name,items:[item(name)]}};
 };
 const data=load("data",{fetch},["fetchIndex","fetchDay","isDate"]);
 const storage=load("storage",{isDate:data.isDate,localStorage,window:new EventTarget()},["readReviews","updateReview","importReviews","getStatus"]);
 const board=load("board",{...data,...storage},["datesToLoad","loadBoard","backfillSavedDates","boardView"]);
 const open=async(tab="saved")=>{
  const result=await board.loadBoard(storage.readReviews());
  const current=board.backfillSavedDates(result.entries);
  return {...result,...board.boardView(result.entries,current,tab,result.failedDays)};
 };
 return {...storage,...board,requests,values,key,open};
}

test("saved date outside recent 35 days is fetched once and remains visible on reopen",async()=>{
 const old=days[50],recent=days[0];
 const f=fixture({[id(old)]:{saved:true,date:old,status:"reading"},[id(recent)]:{saved:false,date:recent},invalid:{date:"../../invalid"}});
 for(let i=0;i<2;i++){
  f.requests.length=0;
  const view=await f.open();
  assert.deepEqual(view.items.map(e=>e.item.id),[id(old)]);
  assert.equal(view.empty,false);assert.equal(view.incomplete,false);
  assert.deepEqual(f.requests,["index",...days.slice(0,35),old]);
  assert.equal(f.boardView(view.entries,f.readReviews(),"reading",0).items.length,1);
 }
});

test("one failed day does not hide other saved articles or become an empty list",async()=>{
 const f=fixture({[id(days[0])]:{saved:true,date:days[0]},[id(days[1])]:{saved:true,date:days[1]}},[days[0]]);
 const view=await f.open();
 assert.deepEqual(view.items.map(e=>e.item.id),[id(days[1])]);
 assert.equal(view.failedDays,1);assert.equal(view.incomplete,true);assert.equal(view.empty,false);
 assert.equal(f.readReviews()[id(days[0])].saved,true);
});

test("a genuinely empty list has no failure indication",async()=>{
 const view=await fixture().open();
 assert.equal(view.items.length,0);assert.equal(view.empty,true);assert.equal(view.incomplete,false);
});

test("legacy saved reviews are backfilled only when their article is loaded",async()=>{
 const recent=id(days[0]),old=id(days[50]);
 const f=fixture({[recent]:{saved:true},[old]:{saved:true,notes:"keep"}});
 const view=await f.open();
 assert.equal(f.readReviews()[recent].date,days[0]);
 assert.deepEqual(f.readReviews()[old],{saved:true,notes:"keep"});
 assert.equal(view.incomplete,true);assert.equal(view.empty,false);
 assert.deepEqual(f.requests,["index",...days.slice(0,35)]);
});

test("legacy storage and backup round trip preserve dates and unsaving keeps reading history",async()=>{
 const old=id(days[50]),legacy=id(days[0]);
 const f=fixture({[old]:{saved:true,date:days[50],status:"finished"},[legacy]:{saved:true}});
 assert.deepEqual(f.readReviews()[legacy],{saved:true});
 const backup=JSON.stringify({version:1,reviews:f.readReviews()});
 f.values.delete(f.key);assert.equal(f.importReviews(backup),2);
 assert.equal(f.readReviews()[old].date,days[50]);
 f.importReviews(JSON.stringify({version:1,reviews:{[old]:{saved:true,status:"finished"}}}));
 assert.equal(f.readReviews()[old].date,days[50]);
 f.updateReview(old,{saved:false});
 const view=await f.open();
 assert.deepEqual(view.items.map(e=>e.item.id),[legacy]);
 assert.equal(f.readReviews()[old].date,days[50]);
 assert.equal(f.boardView(view.entries,f.readReviews(),"finished",0).items.length,1);
});

test("all day requests failing with saved records is not a true empty list",async()=>{
 const f=fixture({[id(days[0])]:{saved:true,date:days[0]}},days);
 const view=await f.open();
 assert.equal(view.items.length,0);assert.equal(view.failedDays,35);
 assert.equal(view.incomplete,true);assert.equal(view.empty,false);
});
