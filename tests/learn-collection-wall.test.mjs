import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read=path=>fs.readFileSync(path,"utf8");

test("Learn collection wall pairs owner notes and recent photos, records studied state, and reuses the photo lesson handoff",()=>{
 const wall=read("web-spa/src/pages/LearnCollectionWall.tsx");
 assert.match(wall,/readPhotos\(current,0\)/);assert.match(wall,/readPhotos\(current,1\)/);assert.match(wall,/setPhotos\(recent\.slice\(0,5\)\)/);
 assert.match(wall,/readNotes\(current\)/);assert.match(wall,/notes\.find\(item=>item\.id===photo\.id\)/);
 assert.match(wall,/koolo_learn_photo_studied_v1:/);assert.match(wall,/encodeURIComponent\(owner\)/);assert.match(wall,/localStorage\.setItem\(marksKey\(owner\)/);
 assert.match(wall,/stageHomePhoto\(file/);assert.match(wall,/photoFile\(owner,photo\)/);assert.match(wall,/navigate\(HOME_PHOTO_ROUTE/);
 assert.match(wall,/changeNote\(owner,note,true\)/);assert.match(wall,/deletePhoto\(owner,photo\.id\)/);assert.match(wall,/window\.confirm/);
 assert.match(wall,/loading="lazy"/);assert.match(wall,/onViewAll/);assert.match(wall,/navigate\("\/account"\)/);
});

test("Learn wall keeps capture and teacher area lazy and preserves outlined icons",()=>{
 const page=read("web-spa/src/pages/LearnSectionPage.tsx"),wall=read("web-spa/src/pages/learnCollectionWall.css");
 assert.match(page,/const LearnCollectionWall=lazy\(/);assert.match(page,/const VoiceNotes=lazy\(/);
 assert.match(wall,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);assert.match(wall,/prefers-reduced-motion:reduce/);
 assert.match(wall,/min-height:44px/);assert.doesNotMatch(wall,/Icon name=/);
 assert.match(read("web-spa/src/pages/LearnCollectionWall.tsx"),/const PhotoNoteClass=lazy\(/);
 const capture=read("web-spa/src/pages/PhotoNoteClass.tsx");assert.match(capture,/openRequest=0/);assert.match(capture,/hideEntry=false/);assert.match(capture,/onSaved\?\.\(\)/);
});

test("collection wall copy is translated as non-empty string leaves in every configured locale",()=>{
 const locales=JSON.parse(read("config/ui-locales.json")).locales;
 for(const {code} of locales){
  const copy=JSON.parse(read(`web-spa/src/i18n/locales/${code}/photoNoteClass.json`));
  for(const key of ["wallSubtitle","wallAdd","wallEmpty","wallLogin","wallPending","wallAgain","wallAll","wallLoadError","wallLabel"]){
   assert.equal(typeof copy[key],"string",`${code}:${key} is a string`);assert.ok(copy[key].trim(),`${code}:${key} is not empty`);
  }
 }
});
