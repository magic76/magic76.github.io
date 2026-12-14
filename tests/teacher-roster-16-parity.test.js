const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
test("Crew Teacher Web carries all 16 Android 1.9.30 tutors with photographic portraits",()=>{
 const src=read("web-spa/src/teacher/teacherProfiles.ts");
 const roster="emma alex james mia sophie lina oliver victor aria ruby leo nora kai olivia ethan chloe".split(" ");
 assert.equal((src.match(/categoryId:/g)||[]).length,roster.length+1);
 for(const id of roster){assert.match(src,new RegExp('id:"'+id+'"'));assert.match(src,new RegExp('teacher-'+id+'\\.(?:webp|jpg)'));}
 for(const id of roster){assert.ok(fs.existsSync(path.join(root,"assets/teacher/teacher-"+id+".webp")),id+" photo missing")}
 assert.match(src,/SIGNATURE TEACHING STRATEGY/);
});
test("Tutor picker has all 16 portraits in a carousel, role style, preview and grounded history",()=>{
 const picker=read("web-spa/src/teacher/TeacherProfilePicker.tsx"),policy=read("web-spa/src/teacher/teacherPolicy.ts");
 const preview=read("web-spa/src/teacher/teacherVoicePreview.ts"),history=read("web-spa/src/teacher/teacherPracticeHistory.ts");
 assert.match(picker,/createPortal/);assert.match(picker,/TEACHER_PROFILES\.map/);assert.match(picker,/teacher-gallery-track/);assert.doesNotMatch(picker,/TEACHER_CATEGORIES|teacher-gallery-search|teacher-gallery-filter/);
 assert.match(picker,/previewStop\.current=previewTeacherVoiceRecorded\(detail,targetLanguage,setPreview/);assert.match(picker,/completedTutorSessions/);
 assert.match(picker,/t\("picker\.previewError"\)/);
 assert.ok(JSON.parse(read("web-spa/src/i18n/locales/zh-TW/teacher.json")).picker.previewError.includes("試聽失敗"));assert.match(picker,/detail\.id===active\?activeVoice:detail\.recommendedVoice/);
 assert.match(preview,/generationConfig/);assert.match(preview,/turnComplete:true/);
 assert.match(preview,/const selectedVoice=catalogVoice\|\|customVoice\|\|await resolveCharacterVoice\("teacher:"\+profile\.id,normalizeLiveVoice\(opts\?\.voice\|\|profile\.recommendedVoice\),selectedModel\)/);
 // The normal teacher picker must not opt into the private custom-character audition.
 assert.doesNotMatch(picker,/customCharacterVoiceId/);
 assert.match(preview,/catalogVoice&&\(!validVoiceId\(catalogVoice\)\|\|!await checkAdminLiveAccess\(\)\)/);
 assert.match(preview,/customVoice&&!validVoiceId\(customVoice\)/);
 assert.match(preview,/voiceName:selectedVoice/);assert.match(preview,/function previewLine/);
 assert.match(preview,/GenerativeService\.BidiGenerateContent/);assert.match(preview,/v1alpha/);
 assert.match(policy,/sceneDemeanor/);assert.match(history,/durationMs<25000/);
});

test("Tutor detail keeps the selection and audition footer outside the scrollable biography",()=>{
 const picker=read("web-spa/src/teacher/TeacherProfilePicker.tsx"),css=read("web-spa/src/styles.css");
 const body=picker.indexOf('<div className="teacher-detail-scroll"'),footer=picker.indexOf('<footer className="teacher-detail-actions">');
 assert.ok(body>=0&&footer>body);
 const content=picker.slice(body,footer),actions=picker.slice(footer,picker.indexOf("</footer>",footer));
 assert.match(content,/<details className="teacher-character-life">/);
 assert.match(content,/completedTutorSessions/);
 assert.match(content,/<\/div>\s*$/);
 assert.doesNotMatch(content,/onClick=\{playPreview\}|onClick=\{\(\)=>choose\(detail\)\}/);
 assert.match(actions,/onClick=\{playPreview\}/);
 assert.match(actions,/onClick=\{\(\)=>choose\(detail\)\}/);
 assert.match(actions,/onClick=\{goBack\}/);
 assert.match(actions,/role="alert"/);
 assert.match(css,/\.teacher-gallery-dialog\{[^}]*display:flex;flex-direction:column;overflow:hidden;[^}]*max-height:min\(88dvh,740px,calc\(100dvh[^}]*safe-area-inset-bottom/);
 assert.match(css,/\.teacher-detail-scroll\{[^}]*flex:0 1 auto;overflow-y:auto;[^}]*min-height:0/);
 assert.match(css,/\.teacher-detail-actions\{flex:none;display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1.3fr\)/);
 assert.match(css,/\.teacher-detail-actions \.btn\{[^}]*min-height:44px;white-space:normal/);
 assert.match(css,/\.teacher-detail-portrait\{[^}]*border-radius:16px/);
 assert.doesNotMatch(picker,/<h3>\{detail\.name\}/);
});
