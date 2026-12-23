const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=path=>fs.readFileSync(path,"utf8");

test("Learn photo-note entry keeps capture, note, prompts and review in one resumable three-step flow",()=>{
 const learn=read("web-spa/src/pages/LearnSectionPage.tsx"),page=read("web-spa/src/pages/PhotoNoteClass.tsx"),css=read("web-spa/src/pages/photoNoteClass.css");
 assert.doesNotMatch(learn,/LearnCollectionWall/);
 assert.match(read("web-spa/src/pages/NotesPage.tsx"),/LearnCollectionWall target=\{ready\?target:"英文"\} native=\{ready\?native:"zh-TW"\}/);
 assert.match(read("web-spa/src/pages/LearnCollectionWall.tsx"),/const PhotoNoteClass=lazy\(/);
 assert.doesNotMatch(learn,/<CustomScenarioEntry/);
 assert.match(page,/capture="environment"/);
 assert.match(page,/accept="image\/\*" onChange/);
 assert.match(page,/setStep\(2\)/);
 assert.match(page,/setStep\(1\)/);
 assert.match(page,/sessionStorage\.setItem\(draftKey/);
 assert.match(page,/setStep\(3\)/);
 assert.match(page,/setStep\("idle"\)/);
 assert.match(page,/const prompts=\["what","say","buy","place"\]/);
 assert.match(page,/photo-note-home-skip.*setStep\(2\)/);
 assert.match(page,/portalMode:"free",startVoice:true/);
 assert.doesNotMatch(read("web-spa/src/pages/LearnCollectionWall.tsx"),/homeMode|orb=\{/);
 assert.match(page,/saveShot\(\{owner,file:draft\.file/);
 assert.match(page,/changeNote\(owner/);
 assert.match(page,/stageHomePhoto\(draft\.file/);
 assert.match(page,/navigate\(CUSTOM_SCENARIO_PATH/);
 assert.match(read("web-spa/src/pages/HomeSavedNote.tsx"),/readPhoto\(owner,id\)/);
 assert.match(page,/listenOnce\(syncSpeechLocale\(native\)/);
 assert.equal((page.match(/<Icon name=/g)||[]).length,1,"every Icon usage is covered by this test");
 for(const slot of ["photo-note-class-dictate"]){
  assert.ok(css.includes("."+slot+" svg"),slot+" has an SVG rule");
  assert.match(css,new RegExp("\\."+slot+" svg\\{[^}]*fill:none;stroke:currentColor;stroke-width:1\\.8;stroke-linecap:round;stroke-linejoin:round"),slot+" has an outlined icon style");
 }
 assert.match(page,/pressed\?\?requestPhotoCamera\(facing\)/);
 assert.match(read("web-spa/src/pages/photoCamera.ts"),/getUserMedia\(\{video:\{facingMode:\{ideal:facing\}/);
 assert.match(page,/enumerateDevices\(\)/);
 assert.match(page,/captureFrame\(\)/);
 assert.match(page,/canvas\.toBlob/);
 assert.match(page,/navigator\.vibrate\?\.\(12\)/);
 assert.match(page,/photo-note-class-shutter/);
 assert.match(page,/photo-note-class-stamp/);
 assert.match(page,/setCameraError\(true\)/);
 assert.match(page,/camera.current\?\.click\(\)\}>{t\("phoneCamera"\)/);
 assert.match(page,/album.current\?\.click\(\)\}>{t\("album"\)/);
 assert.match(css,/photo-image-develop/);
 assert.match(css,/photo-note-class-review-polaroid/);
 assert.match(css,/\.photo-note-class-text-polaroid\{display:grid;grid-template-rows:auto auto auto;gap:8px/);
 assert.match(css,/\.photo-note-class-text-polaroid p\{min-height:0;margin:0/);
 assert.match(read("web-spa/src/pages/homeSavedNote.css"),/photo-note-class-saved-polaroid/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/min-height:44px/);
 assert.doesNotMatch(page,/fetch\s*\(|geminiKey|trackUsageEvent/);
});

test("photo-note prompts and labels are complete localized strings in every configured locale",()=>{
 const locales=JSON.parse(read("config/ui-locales.json")).locales;
 for(const {code} of locales){
  const copy=JSON.parse(read(`web-spa/src/i18n/locales/${code}/photoNoteClass.json`));
  for(const key of ["entry","hint","title","stepLabel","takePhoto","album","noteLabel","placeholder","saveAndStudy","saveOnly","continue","livePreview","cameraFallback","phoneCamera","shutter","switchCamera","pending"])assert.ok(typeof copy[key]==="string"&&copy[key].trim(),code+"/"+key);
  assert.deepEqual(Object.keys(copy.prompts),["what","say","tell","buy","place","price"]);
  assert.ok(Object.values(copy.prompts).every(value=>typeof value==="string"&&value.trim()),code+"/prompts");
 }
});

test("current home capture waits for confirmed identity before save and hides another member's saved preview",()=>{
 const home=read("web-spa/src/pages/VoicePortalPage.tsx"),capture=read("web-spa/src/pages/PhotoNoteClass.tsx");
 assert.match(home,/const HomePhotoNote=lazy\(\(\)=>import\("\.\/PhotoNoteClass"\)/);
 assert.match(home,/captureMounted&&<Suspense fallback=\{null\}><HomePhotoNote/);
 const preview=read("web-spa/src/pages/HomeSavedNote.tsx");
 assert.match(preview,/\{account\}=useAssessmentAccount\(\),memberId=account\?\.user\?\.id\|\|null/);
 assert.match(capture,/if\(!getAssessmentMemberId\(\)\)await fetchAccountSession\(\)\.catch/);
 assert.match(capture,/const owner=getAssessmentMemberId\(\);\s*if\(!liveRef\.current\)return;\s*if\(!owner\)\{try\{if\(await persistSession\(\)&&liveRef\.current\)navigate\("\/account"\)/);
 assert.match(preview,/const ownSaved=memberId&&saved\?\.owner===memberId&&getAssessmentMemberId\(\)===memberId\?saved:null/);
 assert.match(preview,/loaded\?\.owner===memberId&&loaded.photo.id===ownSaved.id/);
 assert.match(preview,/if\(active&&photo&&getAssessmentMemberId\(\)===owner\)setLoaded/);
 assert.match(preview,/return\(\)=>\{active=false\}/);
 assert.match(preview,/if\(!stringsReady\|\|!ownSaved\)return null/);
 assert.match(preview,/<article className="photo-note-class-saved"/);
 assert.doesNotMatch(capture,/<article className="photo-note-class-saved"/);
 assert.match(preview,/if\(!ownSaved\|\|getAssessmentMemberId\(\)!==ownSaved.owner\)return/);
});
