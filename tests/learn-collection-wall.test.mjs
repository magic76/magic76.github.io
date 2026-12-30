import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read=path=>fs.readFileSync(path,"utf8");

test("notes route restores the verified account before reading its collection and rejects stale reads",()=>{
 const route=read("web-spa/src/pages/NotesPage.tsx"),wall=read("web-spa/src/pages/LearnCollectionWall.tsx");
 const account=read("web-spa/src/teacher/useAssessmentAccount.ts");
 assert.match(route,/<LearnCollectionWall/);
 assert.match(account,/useSyncExternalStore\(subscribeAssessmentMember,getAssessmentMemberId,\(\)=>null\)/);
 assert.match(account,/void fetchAccountSession\(\)/);
 assert.match(wall,/\{account,loading\}=useAssessmentAccount\(\),owner=account\?\.user\?\.id\|\|null/);
 assert.match(wall,/const current=owner;\s*if\(getAssessmentMemberId\(\)!==current\)return/);
 assert.match(wall,/const valid=\(\)=>revision===refreshRevision\.current&&getAssessmentMemberId\(\)===current/);
 assert.match(wall,/if\(!current\)\{setPhotos\(\[\]\);setNotes\(\[\]\);setMarks\(\{\}\)/);
 assert.match(wall,/const rows=await readPhotos\(current,index\);if\(!valid\(\)\)return/);
 assert.match(wall,/if\(!valid\(\)\)return;\s*const nextNotes=readNotes\(current\),nextMarks=finishPending\(current\)/);
 assert.match(wall,/if\(!loading\)void refresh\(\)/);
 assert.match(wall,/const cancelRefresh=useCallback\(\(\)=>\{refreshRevision\.current\+\+\},\[\]\)/);
 assert.match(wall,/return cancelRefresh/);
 assert.match(wall,/fetchAccountSession\(\{fresh:true\}\)/);
 assert.match(wall,/window\.addEventListener\("focus",sync\)/);
 assert.match(wall,/window\.removeEventListener\("focus",sync\)/);
 assert.match(wall,/const currentLoaded=!loading&&loaded&&loadedOwner===owner/);
 assert.match(wall,/\{!currentLoaded\?<CollectionWallLoading\/>/);
});

test("Learn collection wall pages owner photos and defers studied state until a substantial session",()=>{
 const wall=read("web-spa/src/pages/LearnCollectionWall.tsx");
 assert.match(wall,/readPhotos\(current,index\)/);assert.match(wall,/PAGE_SIZE=6, READ_PAGE_SIZE=5/);assert.match(read("web-spa/src/pages/learnCollectionWall.css"),/scroll-snap-align/);
 assert.match(wall,/readNotes\(current\)/);assert.match(wall,/notes\.find\(item=>item\.id===photo\.id\)/);
 assert.match(wall,/koolo_learn_photo_studied_v1:/);assert.match(wall,/encodeURIComponent\(owner\)/);assert.match(wall,/MIN_STUDY_MS=30_000/);assert.match(wall,/startedAt:Date\.now\(\)/);assert.match(wall,/Date\.now\(\)-pending\.startedAt>=MIN_STUDY_MS/);assert.match(wall,/localStorage\.removeItem\(key\)/);
 assert.match(wall,/wallMarkPending/);assert.match(wall,/wallMarkStudied/);assert.match(wall,/wallEdit/);assert.match(wall,/wallDone/);
 assert.match(wall,/stageHomePhoto\(file/);assert.match(wall,/photoFile\(owner,photo\)/);assert.match(wall,/navigate\(HOME_PHOTO_ROUTE/);
 assert.match(wall,/changeNote\(owner,note,true\)/);assert.match(wall,/preparePhotoRemoval\(owner,photo\.id\)/);assert.doesNotMatch(wall,/window\.confirm/);
 assert.match(wall,/loading="lazy"/);assert.match(wall,/navigate\("\/account"\)/);assert.doesNotMatch(wall,/wallAll/);
});

test("Learn wall keeps capture and teacher area lazy and preserves outlined icons",()=>{
 const page=read("web-spa/src/pages/NotesPage.tsx"),learn=read("web-spa/src/pages/LearnSectionPage.tsx"),wall=read("web-spa/src/pages/learnCollectionWall.css");
 assert.match(page,/const LearnCollectionWall=lazy\(/);assert.match(learn,/const PictureEnglishEntryCard=lazy\(/);assert.match(learn,/const TheaterShelf=lazy\(/);assert.doesNotMatch(learn,/LearnCollectionWall/);
 const loading=read("web-spa/src/pages/collectionWallLoading.css");
 assert.match(page,/import \{CollectionWallLoading\} from "\.\/CollectionWallLoading"/);assert.match(loading,/\.learn-collection-loading-cards\{[^}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);assert.match(loading,/\.learn-collection-loading-card\{[^}]*animation:learn-collection-loading-shimmer/);assert.match(loading,/prefers-reduced-motion:reduce/);assert.match(wall,/\.learn-collection-image-frame:after/);assert.match(wall,/3px 8px 13px #483d2d20/);assert.match(wall,/2px 5px 10px #483d2d12/);
 assert.match(wall,/min-height:44px/);assert.doesNotMatch(wall,/Icon name=/);
 assert.match(read("web-spa/src/pages/LearnCollectionWall.tsx"),/const PhotoNoteClass=lazy\(/);
 const capture=read("web-spa/src/pages/PhotoNoteClass.tsx");assert.match(capture,/openRequest=0/);assert.doesNotMatch(capture,/photo-note-class-saved/);assert.match(capture,/onSaved\?\.\(\)/);
});

test("collection wall copy is translated as non-empty string leaves in every configured locale",()=>{
 const locales=JSON.parse(read("config/ui-locales.json")).locales;
 for(const {code} of locales){
  const copy=JSON.parse(read(`web-spa/src/i18n/locales/${code}/photoNoteClass.json`));
  for(const key of ["wallSubtitle","wallAdd","wallEmpty","wallLogin","wallPending","wallAgain","wallLoadError","wallLabel","wallEdit","wallDone","wallDelete","wallDeleted","wallUndo","wallMarkPending","wallMarkStudied","wallPages","wallPage"]){
   assert.equal(typeof copy[key],"string",`${code}:${key} is a string`);assert.ok(copy[key].trim(),`${code}:${key} is not empty`);
  }
 }
});

test("wall preview keeps study explicit and locks one direction with pinch cancellation",()=>{
 const wall=read("web-spa/src/pages/LearnCollectionWall.tsx"),preview=read("web-spa/src/pages/WallPhotoPreview.tsx");
 assert.match(wall,/editing\?editCaption\(photo,note\):setPreview\(photo\.id\)/);
 assert.match(wall,/selected=preview&&currentLoaded&&photos\.find/);
 assert.match(wall,/source\.getBoundingClientRect\(\)/);
 assert.match(wall,/card\.dataset\.wallId===selected\.id/);
 assert.match(preview,/node\.showModal\(\)/);
 assert.match(preview,/onPointerCancel=\{release\} onLostPointerCapture=\{release\}/);
 assert.match(preview,/event\.type==="pointerup"/);
 assert.match(preview,/!event\.isPrimary&&drag\.current/);
 assert.match(preview,/if\(!start\.axis\)/);
 assert.match(preview,/d>110\|\|v>\.65/);
 assert.match(preview,/if\(!motion\(\)\|\|!node\.animate\)/);
 assert.match(preview,/haptics\.success\(\);onStudy\(\)/);
 assert.match(wall,/study\(selected,selectedNote\)/);
});

test("each undo cancels its own deferred removal, leaving the original commit order intact",()=>{
 const wall=read("web-spa/src/pages/LearnCollectionWall.tsx");
 assert.match(wall,/clearTimeout\(entry.timer\)[\s\S]*restoring.current=entry.photo.id/);
 assert.match(wall,/setTimeout\(commit,5000\)[\s\S]*if\(motion\(\)&&card\?\.animate\)[\s\S]*async function commit/);
 assert.match(wall,/changeNote\(owner,note,true\)[\s\S]*await deletePhoto\(\)[\s\S]*readMarks\(owner\)[\s\S]*setPhotos\(items=>items\.filter/);
 assert.match(wall,/cancelHold\(\);flush\(\);entries.clear\(\)/);
 assert.match(wall,/positions\.current\.clear\(\)/);
});

test("photo handoff is an explicit, one-time preview of a verified member's existing photo",async()=>{
 const {stripTypeScriptTypes}=await import("node:module");
 const wall=read("web-spa/src/pages/LearnCollectionWall.tsx"),media=read("web-spa/src/pages/photoNoteMedia.ts");
 const src=stripTypeScriptTypes(media.replace(/^import .*$/gm,"").replace(/^export /gm,""));
 let hidden=null,owner="a:b";
 const canPreview=Function("getAssessmentMemberId","localStorage",src+";return canPreviewPhoto")(()=>owner,{getItem:key=>{
  assert.equal(key,"crew_home_hide_message_preview_v1");if(hidden==="blocked")throw Error();return hidden;
 }});
 const id="learn-photo:a%3Ab:123:token";
 assert.equal(canPreview(owner,id),true);
 for(const bad of [null,42,{},"learn-photo:a:123:token"])assert.equal(canPreview(owner,bad),false);
 owner="a";assert.equal(canPreview("a:b",id),false);assert.equal(canPreview(owner,id),false);
 owner="a:b";hidden="1";assert.equal(canPreview(owner,id),false);
 hidden="blocked";assert.equal(canPreview(owner,id),false);
 assert.match(wall,/navigation==="PUSH"\?location\.state\?\.previewPhotoId/);
 assert.match(wall,/requested\.current=undefined;\s*if\(owner&&canPreviewPhoto\(owner,id\)&&stored\.some\(photo=>photo\.id===id\)\)setPreview\(id\)/);
 assert.match(wall,/photos\.length===0&&pageIndex===0&&<div className="learn-collection-empty">\s*<PhotoMoment/);
 assert.doesNotMatch(wall,/📦|learn-empty-q/);
});
