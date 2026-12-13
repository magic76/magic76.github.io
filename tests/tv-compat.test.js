const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "web-spa/public/tv/index.html"), "utf8");
const classic = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function runProbe(major, modern, modules = modern) {
  const elements = {
    report: {textContent: ""},
    summary: {textContent: ""},
    retry: {addEventListener() {}},
    "open-site": {},
    "open-compat": {}
  };
  const window = {
    kooloTvModules: modules,
    kooloTvModern: modern,
    addEventListener(name, fn) { if (name === "load") fn(); },
    setTimeout(fn) { fn(); }
  };
  const document = {
    getElementById(id) { return elements[id]; },
    addEventListener() {}
  };
  vm.runInNewContext(classic, {
    window, document, navigator: {userAgent: "Mozilla/5.0 Chrome/" + major + ".0"}
  });
  return elements;
}

test("TV entry is independent of the modern app bundle and does not request access", () => {
  assert.match(html, /name="robots" content="noindex,nofollow"/);
  assert.match(html, /id="open-site" href="\//);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href=|navigator\.mediaDevices\.getUserMedia\s*\(|fetch\s*\(/);
  assert.match(html, /<script type="module">window\.kooloTvModules = true;/);
});

test("TV report works without modern modules or browser APIs", () => {
  const result = runProbe(53, false);
  assert.match(result.report.textContent, /Chromium: 53/);
  assert.match(result.report.textContent, /ES modules: NO/);
  assert.match(result.report.textContent, /Modern syntax .*: NO/);
  assert.match(result.report.textContent, /Microphone API: NO/);
  assert.match(result.summary.textContent, /舊版瀏覽器/);
});

test("modern browser report is not presented as full feature acceptance", () => {
  const result = runProbe(132, true);
  assert.match(result.report.textContent, /ES modules: YES/);
  assert.match(result.report.textContent, /Modern syntax .*: YES/);
  assert.match(result.summary.textContent, /仍需實際測試/);
});

const checkBuild = process.env.CREW_CLOUDFLARE_TEST === "1" ? test : test.skip;
checkBuild("Cloudflare output preserves the standalone TV diagnostic", () => {
  assert.equal(fs.readFileSync(path.join(root, "dist/tv/index.html"), "utf8"), html);
});

test("real TV fixture: Chromium 79 supports modules but not newer syntax", () => {
  const result = runProbe(79, false, true);
  assert.match(result.report.textContent, /Chromium: 79/);
  assert.match(result.report.textContent, /ES modules: YES/);
  assert.match(result.report.textContent, /Modern syntax .*: NO/);
  assert.match(html, /id="open-compat" href="\/tv\/app\/"/);
  assert.match(html, /id="open-site" href="\/"/);
});

test("TV-only runtime shims support missing Chromium 79 APIs", () => {
  const source = fs.readFileSync(path.join(root, "web-spa/src/tv/polyfills.mjs"), "utf8");
  const context = vm.createContext({});
  vm.runInContext(`
    delete Object.hasOwn;
    delete Array.prototype.at;
    delete String.prototype.replaceAll;
    var crypto = {getRandomValues: function(bytes) { bytes.fill(255); return bytes; }};
  `, context);
  vm.runInContext('"use strict";\n' + source, context);
  assert.equal(vm.runInContext("Object.hasOwn({a:1}, 'a')", context), true);
  assert.equal(vm.runInContext("Object.hasOwn({}, 'toString')", context), false);
  assert.equal(vm.runInContext("[1,2,3].at(-1)", context), 3);
  assert.equal(vm.runInContext("[1].at(3)", context), undefined);
  assert.equal(vm.runInContext("'a.b.b'.replaceAll('.', '$&!')", context), "a.!b.!b");
  assert.equal(vm.runInContext("'aaa'.replaceAll(/a/g, 'b')", context), "bbb");
  assert.throws(() => vm.runInContext("'a'.replaceAll(/a/, 'b')", context));
  assert.match(vm.runInContext("crypto.randomUUID()", context), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  const native = vm.createContext({});
  vm.runInContext("var old = Array.prototype.at;", native);
  vm.runInContext('"use strict";\n' + source, native);
  assert.equal(vm.runInContext("Array.prototype.at === old", native), true);
});

test("TV bundle uses Chromium 79 and the shared entry with no PWA bootstrap", () => {
  const build = fs.readFileSync(path.join(root, "scripts/build-tv-compat.mjs"), "utf8");
  assert.match(build, /target:"chrome79"/);
  assert.match(build, /cssTarget:"chrome79"/);
  assert.match(build, /mode:"tv-compat"/);
  assert.match(build, /publicDir:false/);
  assert.match(build, /base:"\/"/);
  assert.match(build, /assetsDir:"tv\/app\/assets"/);
  const entry = fs.readFileSync(path.join(root, "web-spa/src/tv/entry.ts"), "utf8");
  assert.ok(entry.indexOf('import "./polyfills.mjs"') < entry.indexOf('import "../main"'));
  const main = fs.readFileSync(path.join(root, "web-spa/src/main.tsx"), "utf8");
  assert.match(main, /const legacy = [^;]+import\.meta\.env\.MODE==="tv-compat"/);
  const guard=main.match(/if\((import\.meta\.env\.MODE[^{}]+)\)\{\s*if\(document\.readyState==="complete"\)ensureCrewPwaUpdates\(\);\s*else window\.addEventListener\("load",ensureCrewPwaUpdates,\{once:true\}\);\s*\}/);
  assert.ok(guard,"Both immediate and deferred PWA bootstrap must be guarded");
  const enabled=Function("mode","isFortuneDomain","return "+guard[1].replace("import.meta.env.MODE","mode"));
  for(const fortune of [false,true]){
    assert.equal(enabled("tv-compat",()=>fortune),false,"TV must never bootstrap the PWA");
  }
  assert.equal(enabled("production",()=>false),true,"Main website keeps PWA updates");
  assert.equal(enabled("production",()=>true),false,"Fortune hostname must not install the main-site PWA");
});

test("legacy script loader redirects only the three TV runtime scripts and preserves versions", async () => {
  const {stripTypeScriptTypes} = require("node:module");
  const runtime = fs.readFileSync(path.join(root, "web-spa/src/lib/runtime.ts"), "utf8");
  const start = runtime.indexOf("const loaded=new Map");
  const end = runtime.indexOf("/** Validate the legacy global contract", start);
  assert.ok(start >= 0 && end > start);
  const code = stripTypeScriptTypes(runtime.slice(start,end), {mode:"strip"}).replace(/\bexport\s+/g,"");
  const requested = [];
  const context = {
    window: {location:{pathname:"/tv/app/"}},
    currentBuild: {buildId:"tv build"},
    document: {
      createElement() { return {}; },
      head: {appendChild(script) { requested.push(script.src); script.onload(); }}
    },
    setTimeout() { return 1; },
    clearTimeout() {}
  };
  const load = vm.runInNewContext(code+"\nloadScript",context);
  await load("/crew.js");
  await load("/crew-live.js?v=exact");
  await load("/crew-live-ui.js");
  await load("/features/shared/db.js");
  await load("https://cdn.example.test/crew-live.js");
  context.window.location.pathname="/learn";
  await load("/crew-live.js?v=exact");
  context.window.location.pathname="/tv/app-other";
  await load("/crew.js");
  assert.deepEqual(requested,["/tv/app/crew.js?v=tv%20build","/tv/app/crew-live.js?v=exact","/tv/app/crew-live-ui.js?v=tv%20build","/features/shared/db.js","https://cdn.example.test/crew-live.js","/crew-live.js?v=exact","/crew.js?v=tv%20build"]);
});

test("TV boot diagnostics execute before modules and report blocked storage without exposing pairing credentials",()=>{
 const source=fs.readFileSync(path.join(root,"web-spa/tv/app/index.html"),"utf8");
 const script=source.match(/<script data-cfasync="false">([\s\S]*?)<\/script>/)[1];
 const elements={"root":{},"tv-boot":{},"tv-boot-message":{},"tv-boot-error":{},"tv-boot-probe":{}};
 const events={},parent={};let timeout;
 const window={parent,addEventListener:(name,fn)=>{events[name]=fn;},setTimeout:fn=>{timeout=fn},MessageChannel:function(){}};
 Object.defineProperty(window,"localStorage",{get(){throw Error("storage denied")}});
 const document={getElementById:id=>elements[id],createElement:()=>({noModule:true}),addEventListener(){}};
 vm.runInNewContext(script,{window,document,navigator:{userAgent:"Chrome/79.0"},MutationObserver:class{observe(){} disconnect(){}}});
 assert.match(elements["tv-boot-probe"].textContent,/Classic JS: OK/);
 assert.match(elements["tv-boot-probe"].textContent,/Chromium: 79/);
 assert.match(elements["tv-boot-probe"].textContent,/Storage: BLOCKED/);
 events.message({source:parent,origin:"file://com.example.hellotv",data:{type:"koolo-lg-mic-v1",nonce:"secret-nonce"},ports:[{}]});
 assert.match(elements["tv-boot-probe"].textContent,/Parent handshake: LG app file origin/);
 assert.doesNotMatch(elements["tv-boot-probe"].textContent,/secret-nonce/);
 events.error({message:"error https://koolo.app/tv/app/?lgMic=secret-nonce"});
 assert.doesNotMatch(elements["tv-boot-error"].textContent,/secret-nonce/);
 elements["tv-boot-error"].textContent="";timeout();
 assert.match(elements["tv-boot-error"].textContent,/Startup did not mount/);
});
