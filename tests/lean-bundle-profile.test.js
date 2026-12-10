const test=require("node:test");
const assert=require("node:assert/strict");
const {mkdtempSync,mkdirSync,writeFileSync,rmSync}=require("node:fs");
const {tmpdir}=require("node:os");
const {join,resolve}=require("node:path");
const {spawnSync}=require("node:child_process");
const {gzipSync}=require("node:zlib");
const {randomBytes}=require("node:crypto");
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

test("Cloudflare dist is checked explicitly while the default still checks Pages",()=>{
 const dir=mkdtempSync(join(tmpdir(),"lean-bundle-target-"));
 try{
  const manifest={"index.html":{file:"entry.js",isEntry:true},"src/teacher/ShortsPage.tsx":{file:"shorts.js",isDynamicEntry:true}};
  const pages=Buffer.from("crew-app-old-artifact"),cloudflare=randomBytes(260*1024);
  for(const [target,entry] of [["crew-app",pages],["dist",cloudflare]]){
   const output=join(dir,target);
   mkdirSync(join(output,".vite"),{recursive:true});
   writeFileSync(join(output,".vite/manifest.json"),JSON.stringify(manifest));
   writeFileSync(join(output,"entry.js"),entry);
   writeFileSync(join(output,"shorts.js"),"shorts");
  }
  const run=(...args)=>spawnSync(process.execPath,[resolve("scripts/check-bundle.mjs"),...args],{cwd:dir,encoding:"utf8"});
  const profile=result=>JSON.parse(result.stdout.split("\n").find(line=>line.startsWith("BUNDLE_PROFILE ")).slice(15));
  const pagesResult=run();
  assert.equal(pagesResult.status,0,pagesResult.stderr);
  assert.equal(profile(pagesResult).entry.jsGzip,gzipSync(pages).length);
  const cloudflareResult=run("dist");
  assert.equal(cloudflareResult.status,1,cloudflareResult.stderr);
  assert.equal(profile(cloudflareResult).entry.jsGzip,gzipSync(cloudflare).length);
  assert.match(cloudflareResult.stderr,/Initial JS exceeds 180 KiB gzip budget/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
