import {readFileSync,existsSync} from "node:fs";
import {resolve,join} from "node:path";
import {gzipSync} from "node:zlib";

/** Compressed static-import closure, NOT the sum of on-demand route chunks. */
const output=resolve(process.argv[2] || "crew-app");
const manifestPath=join(output,".vite","manifest.json");
if(!existsSync(manifestPath))throw Error("Missing Vite manifest. Run npm run build:web first.");
const manifest=JSON.parse(readFileSync(manifestPath,"utf8"));
const entries=Object.values(manifest).filter(x=>x.isEntry);
if(entries.length!==1)throw Error("Expected exactly one browser entry, got "+entries.length);
const entryKey=Object.keys(manifest).find(key=>manifest[key]===entries[0]);
function closure(keys){
 const seen=new Set();
 function visit(name){
  if(seen.has(name))return;
  const item=manifest[name];
  if(!item)throw Error("Missing dependency "+name+" in Vite manifest");
  seen.add(name);
  for(const dependency of item.imports||[])visit(dependency);
 }
 for(const key of keys)visit(key);
 return seen;
}
const seen=closure([entryKey]);
const sizes=new Map();
const gzipBytes=file=>{
 if(!sizes.has(file))sizes.set(file,gzipSync(readFileSync(join(output,file))).length);
 return sizes.get(file);
};
const initialFiles=[...new Set([...seen].map(key=>manifest[key].file).filter(Boolean))];
const initialGzip=initialFiles.reduce((total,file)=>total+gzipBytes(file),0);
const shorts=Object.entries(manifest).find(([key])=>key.endsWith("/ShortsPage.tsx"));
if(!shorts)throw Error("Crew Shorts must be dynamically imported, not part of the main bundle.");
const shortsGzip=gzipBytes(shorts[1].file);
const kib=bytes=>(bytes/1024).toFixed(1)+" KiB";
console.log("Entry + statically imported JS (gzip): "+kib(initialGzip));
console.log("Crew Shorts route chunk (gzip): "+kib(shortsGzip));
console.log("JS route chunks: "+Object.values(manifest).filter(x=>x.isDynamicEntry).length);
// Report static CSS and complete JS/CSS closure for every dynamic entry.
// Do not traverse dynamicImports: those are optional future work, not first load.
function files(keys){
 const js=new Set(),css=new Set();
 for(const key of keys){
  const item=manifest[key];
  if(item.file?.endsWith(".js"))js.add(item.file);
  for(const asset of item.css||[])css.add(asset);
 }
 return {js,css};
}
const sum=set=>[...set].reduce((total,file)=>total+gzipBytes(file),0);
const subtract=(all,base)=>new Set([...all].filter(file=>!base.has(file)));
const initial=files(seen);
const routes=Object.entries(manifest).filter(([,item])=>item.isDynamicEntry).map(([key])=>{
 const route=files(closure([entryKey,key]));
 return {key,jsGzip:sum(route.js),cssGzip:sum(route.css),extraJsGzip:sum(subtract(route.js,initial.js)),extraCssGzip:sum(subtract(route.css,initial.css))};
});
console.log("BUNDLE_PROFILE "+JSON.stringify({schemaVersion:1,entry:{jsGzip:sum(initial.js),cssGzip:sum(initial.css)},routes}));
if(initialGzip>180*1024)throw Error("Initial JS exceeds 180 KiB gzip budget: "+kib(initialGzip));
if(shortsGzip>30*1024)throw Error("Crew Shorts page exceeds 30 KiB gzip budget: "+kib(shortsGzip));
