const test=require("node:test");
const assert=require("node:assert/strict");
const {mkdtempSync,mkdirSync,writeFileSync,rmSync}=require("node:fs");
const {tmpdir}=require("node:os");
const {join,resolve}=require("node:path");
const {spawnSync}=require("node:child_process");
const {gzipSync}=require("node:zlib");
test("bundle profile counts transitive static CSS and JS once, excludes optional dynamic imports",()=>{
 const dir=mkdtempSync(join(tmpdir(),"lean-bundle-"));
 try{
  mkdirSync(join(dir,".vite"));
  const assets={"entry.js":"entry","shared.js":"shared","home.js":"home","shorts.js":"shorts","optional.js":"optional","base.css":"body{margin:0}","home.css":".home{display:grid}"};
  for(const [file,data] of Object.entries(assets))writeFileSync(join(dir,file),data);
  const manifest={"index.html":{file:"entry.js",isEntry:true,imports:["shared"],css:["base.css"]},"shared":{file:"shared.js",imports:["index.html"],css:["base.css"]},"src/pages/HomePage.tsx":{file:"home.js",isDynamicEntry:true,imports:["shared"],css:["base.css","home.css"],dynamicImports:["optional"]},"src/teacher/ShortsPage.tsx":{file:"shorts.js",isDynamicEntry:true,imports:["shared"]},"optional":{file:"optional.js",isDynamicEntry:true}};
  writeFileSync(join(dir,".vite/manifest.json"),JSON.stringify(manifest));
  const run=spawnSync(process.execPath,[resolve("scripts/check-bundle.mjs"),dir],{encoding:"utf8"});
  assert.equal(run.status,0,run.stderr);
  const profile=JSON.parse(run.stdout.split("\n").find(line=>line.startsWith("BUNDLE_PROFILE ")).slice(15));
  const size=key=>gzipSync(Buffer.from(assets[key])).length;
  assert.deepEqual(profile.entry,{jsGzip:size("entry.js")+size("shared.js"),cssGzip:size("base.css")});
  assert.deepEqual(profile.routes.find(route=>route.key==="src/pages/HomePage.tsx"),{key:"src/pages/HomePage.tsx",jsGzip:profile.entry.jsGzip+size("home.js"),cssGzip:profile.entry.cssGzip+size("home.css"),extraJsGzip:size("home.js"),extraCssGzip:size("home.css")});
 }finally{rmSync(dir,{recursive:true,force:true})}
});
