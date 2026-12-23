import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read=path=>fs.readFileSync(path,"utf8");

test("collection wall refreshes owner-scoped notes after session restoration and account changes",()=>{
 const wall=read("web-spa/src/pages/LearnCollectionWall.tsx");
 assert.match(wall,/const sync=\(\)=>\{void fetchAccountSession\(\)\.catch\(\(\)=>undefined\)\.finally\(\(\)=>\{if\(active\)void refresh\(\)\}\)\};sync\(\)/);
 assert.match(wall,/const unsubscribe=subscribeAssessmentMember\(\(\)=>\{if\(active\)void refresh\(\)\}\)/);
 assert.match(wall,/window\.addEventListener\("focus",sync\)/);
 assert.match(wall,/return\(\)=>\{active=false;unsubscribe\(\);window\.removeEventListener\("focus",sync\)\}/);
 assert.match(wall,/const current=getAssessmentMemberId\(\);setOwner\(current\)/);
 assert.match(wall,/if\(!current\)\{setPhotos\(\[\]\);setNotes\(\[\]\);setMarks\(\{\}\)/);
 assert.match(wall,/if\(getAssessmentMemberId\(\)!==current\)return;setPhotos\(all\);setNotes\(readNotes\(current\)\)/);
});

test("Learn collection wall pages owner photos and defers studied state until a substantial session",()=>{
 const wall=read("web-spa/src/pages/LearnCollectionWall.tsx");
 assert.match(wall,/readPhotos\(current,index\)/);assert.match(wall,/PAGE_SIZE=5/);assert.match(read("web-spa/src/pages/learnCollectionWall.css"),/scroll-snap-align/);
 assert.match(wall,/readNotes\(current\)/);assert.match(wall,/notes\.find\(item=>item\.id===photo\.id\)/);
 assert.match(wall,/koolo_learn_photo_studied_v1:/);assert.match(wall,/encodeURIComponent\(owner\)/);assert.match(wall,/MIN_STUDY_MS=30_000/);assert.match(wall,/startedAt:Date\.now\(\)/);assert.match(wall,/Date\.now\(\)-pending\.startedAt>=MIN_STUDY_MS/);assert.match(wall,/localStorage\.removeItem\(key\)/);
 assert.match(wall,/wallMarkPending/);assert.match(wall,/wallMarkStudied/);assert.match(wall,/wallEdit/);assert.match(wall,/wallDone/);
 assert.match(wall,/stageHomePhoto\(file/);assert.match(wall,/photoFile\(owner,photo\)/);assert.match(wall,/navigate\(HOME_PHOTO_ROUTE/);
 assert.match(wall,/changeNote\(owner,note,true\)/);assert.match(wall,/deletePhoto\(owner,photo\.id\)/);assert.match(wall,/window\.confirm/);
 assert.match(wall,/loading="lazy"/);assert.match(wall,/navigate\("\/account"\)/);assert.doesNotMatch(wall,/wallAll/);
});

test("Learn wall keeps capture and teacher area lazy and preserves outlined icons",()=>{
 const page=read("web-spa/src/pages/LearnSectionPage.tsx"),wall=read("web-spa/src/pages/learnCollectionWall.css");
 assert.match(page,/const LearnCollectionWall=lazy\(/);assert.match(page,/const VoiceNotes=lazy\(/);
 assert.match(wall,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);assert.match(wall,/prefers-reduced-motion:reduce/);assert.match(wall,/learn-collection-skeleton/);assert.match(wall,/learn-collection-image-frame:after/);assert.match(wall,/3px 8px 13px #483d2d20/);assert.match(wall,/2px 5px 10px #483d2d12/);
 assert.match(wall,/min-height:44px/);assert.doesNotMatch(wall,/Icon name=/);
 assert.match(read("web-spa/src/pages/LearnCollectionWall.tsx"),/const PhotoNoteClass=lazy\(/);
 const capture=read("web-spa/src/pages/PhotoNoteClass.tsx");assert.match(capture,/openRequest=0/);assert.match(capture,/hideEntry=false/);assert.match(capture,/onSaved\?\.\(\)/);
});

test("collection wall copy is translated as non-empty string leaves in every configured locale",()=>{
 const locales=JSON.parse(read("config/ui-locales.json")).locales;
 for(const {code} of locales){
  const copy=JSON.parse(read(`web-spa/src/i18n/locales/${code}/photoNoteClass.json`));
  for(const key of ["wallSubtitle","wallAdd","wallEmpty","wallLogin","wallPending","wallAgain","wallLoadError","wallLabel","wallEdit","wallDone","wallDelete","wallMarkPending","wallMarkStudied","wallPages","wallPage"]){
   assert.equal(typeof copy[key],"string",`${code}:${key} is a string`);assert.ok(copy[key].trim(),`${code}:${key} is not empty`);
  }
 }
});
