import {readFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {gzipSync,brotliCompressSync} from "node:zlib";

// Report only the transitive static closure, not optional dynamic imports.
const output=resolve(process.argv[2]||"dist");
const manifest=JSON.parse(readFileSync(join(output,".vite/manifest.json"),"utf8"));
const entries=Object.entries(manifest).filter(([,item])=>item.isEntry);
if(entries.length!==1)throw Error("Expected one browser entry");
const sizes=new Map();
function size(file){
 if(!sizes.has(file)){
  const bytes=readFileSync(join(output,file));
  sizes.set(file,{raw:bytes.length,gzip:gzipSync(bytes).length,brotli:brotliCompressSync(bytes).length});
 }
 return sizes.get(file);
}
function collect(keys){
 const seen=new Set(),js=new Set(),css=new Set();
 function visit(key){
  if(seen.has(key))return;
  seen.add(key);
  const item=manifest[key];
  if(!item)throw Error("Missing manifest dependency "+key);
  if(item.file?.endsWith(".js"))js.add(item.file);
  for(const file of item.css||[])css.add(file);
  for(const dependency of item.imports||[])visit(dependency);
 }
 for(const key of keys)visit(key);
 return {js,css};
}
function summarize(files){
 return [...files].reduce((sum,file)=>{
  const bytes=size(file);
  return {files:sum.files+1,raw:sum.raw+bytes.raw,gzip:sum.gzip+bytes.gzip,brotli:sum.brotli+bytes.brotli};
 },{files:0,raw:0,gzip:0,brotli:0});
}
const entry=entries[0][0];
const routes=["VoicePortalPage.tsx","LearnSectionPage.tsx","TeacherLiveEntry.tsx"];
const keys=routes.map(name=>{
 const found=Object.keys(manifest).find(key=>key.endsWith("/"+name));
 if(!found)throw Error("Expected lazy route "+name);
 return found;
});
const report=keys.map((key,index)=>{
 const files=collect([entry,key]);
 return {route:routes[index],js:summarize(files.js),css:summarize(files.css)};
});
const base=collect([entry]),combined=collect([entry,...keys]);
const allJs=new Set(Object.values(manifest).map(item=>item.file).filter(file=>file?.endsWith(".js")));
console.log("BUNDLE_TRIAL "+JSON.stringify({trial:process.env.CREW_BUNDLE_TRIAL||"baseline",entry:{js:summarize(base.js),css:summarize(base.css)},routes:report,combined:{js:summarize(combined.js),css:summarize(combined.css)},allJs:summarize(allJs)}));
