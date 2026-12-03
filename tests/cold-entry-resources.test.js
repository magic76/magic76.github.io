const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const read=path=>readFileSync(path,"utf8");

test("SSG preloads only the static JS closure for the cold home and learn routes",()=>{
 const source=read("scripts/prepare-cloudflare.mjs");
 const block=source.slice(source.indexOf("function routeCssLinks(route)"),source.indexOf("// Copy only confirmed public assets"));
 assert.match(block,/for\(const dependency of entry.imports\|\|\[\]\)visit\(dependency\)/);
 assert.doesNotMatch(block,/entry\.dynamicImports/);
 assert.match(block,/if\(route==="\/"\|\|route==="\/learn"\)for\(const asset of jsFiles\)/);
 assert.match(block,/linkedJsAssets.has\(asset\)/);
 assert.match(block,/rel="modulepreload" crossorigin href=/);
 assert.match(block,/existsSync\(join\(out,asset\)\)/);
});

test("teacher feature colors are not part of initial browser CSS",()=>{
 assert.doesNotMatch(read("web-spa/src/main.tsx"),/features\/teacher\/styles\.css/);
 assert.match(read("web-spa/src/teacher/TeacherLayout.tsx"),/features\/teacher\/styles\.css/);
});
