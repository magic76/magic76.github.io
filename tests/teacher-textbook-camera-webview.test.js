const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const read=path=>readFileSync(path,"utf8");

test("textbook photo picker uses a directly tappable input for Android WebView",()=>{
 const page=read("web-spa/src/teacher/TextbookPage.tsx");
 const styles=read("web-spa/src/styles.css");
 assert.match(page,/className="textbook-file-input" type="file" accept="image\/\*" multiple/);
 assert.doesNotMatch(page,/type="file"[^>]*\bhidden\b/);
 assert.match(styles,/\.textbook-upload\{position:relative/);
 assert.match(styles,/\.textbook-file-input\{position:absolute;inset:0;display:block;width:100%;height:100%;opacity:0/);
});

test("expanded live material camera fills viewport and restores on Escape",()=>{
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx");
 const styles=read("web-spa/src/styles.css");
 assert.match(camera,/setExpanded\(v=>!v\)/);
 assert.match(camera,/event\.key==="Escape"\)setExpanded\(false\)/);
 assert.match(camera,/aria-pressed=\{expanded\}/);
 assert.match(styles,/\.material-live-camera\.expanded\{position:fixed;inset:0;z-index:10000/);
 assert.match(styles,/\.material-live-camera\.expanded \.material-camera-frame\{width:100%;height:65vh;height:65dvh/);
});

test("camera captures exactly the centered cover preview in portrait and landscape",()=>{
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx");
 const source=camera.slice(camera.indexOf("function capture("),camera.indexOf("export function MaterialLiveCamera"));
 const {stripTypeScriptTypes}=require("node:module"),vm=require("node:vm");
 let drawn;
 const canvas={width:0,height:0,getContext:()=>({drawImage:(...args)=>{drawn=args.slice(1)}}),toDataURL:()=>"data:image/jpeg;base64,abc"};
 const capture=vm.runInNewContext(stripTypeScriptTypes(source,{mode:"strip"})+";capture",{document:{createElement:()=>canvas}});
 let frame=capture({videoWidth:720,videoHeight:1280,clientWidth:320,clientHeight:200});
 assert.deepEqual(drawn,[0,415,720,450,0,0,720,450]);
 assert.equal(frame.width,720);assert.equal(frame.height,450);
 frame=capture({videoWidth:1920,videoHeight:1080,clientWidth:300,clientHeight:400});
 assert.deepEqual(drawn,[555,0,810,1080,0,0,720,960]);
 assert.equal(frame.width,720);assert.equal(frame.height,960);
 assert.equal(capture({videoWidth:720,videoHeight:1280,clientWidth:0,clientHeight:200}),null);
 assert.match(camera,/lockedFrame.current\|\|capture\(videoRef.current\)/);
 assert.match(camera,/lockedFrame.current=frame;setStill\(frame.preview\)/);
 assert.match(camera,/live.sendPreparedImage\(frame,/);
 const css=read("features/teacher/textbook/styles.css");
 assert.match(css,/\.material-camera-frame.is-active video\{[^}]*object-fit:cover;object-position:center/);
 assert.match(css,/\.material-camera-frame.is-locked img\{object-fit:contain;object-position:center/);
});

test("textbook camera and photo share reachable compact voice controls",()=>{
 const camera=read("web-spa/src/teacher/MaterialLiveCamera.tsx"),page=read("web-spa/src/teacher/TextbookPage.tsx");
 for(const source of [camera,page])assert.match(source,/className="textbook-call-dock"><LiveControls live=\{live\} compact prominentInterrupt/);
 assert.match(page,/<TeacherAvatar profile=\{profile\} decorative/);
 assert.match(page,/<details className="textbook-study-details"/);
 const css=read("features/teacher/textbook/styles.css");
 assert.match(css,/\.textbook-call-dock\{position:fixed;[^}]*bottom:calc\(var\(--nav-h,68px\)/);
});
