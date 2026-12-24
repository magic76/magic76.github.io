import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const read=file=>fs.readFileSync(path.join(import.meta.dirname,"..",file),"utf8");

test("native feel press, dock motion, and optional haptics follow the approved contract",()=>{
 const css=read("web-spa/src/styles.css"),dock=read("web-spa/src/components/mobileNavigation.css");
 const chrome=read("web-spa/src/components/AppChrome.tsx"),photo=read("web-spa/src/pages/PhotoNoteClass.tsx"),haptics=read("web-spa/src/lib/haptics.ts");
 assert.match(css,/\* Shared native-like press feedback/);
 assert.match(css,/scale\(\.94\)/);assert.match(css,/scale\(\.97\)/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)[\s\S]*?transform:none!important/);
 assert.match(css,/-webkit-tap-highlight-color:transparent/);
 assert.match(dock,/\.38s cubic-bezier\(\.3,1\.35,\.45,1\)/);
 assert.match(dock,/crew-dock-icon-pop/);assert.match(dock,/scale\(1\.22\)/);assert.doesNotMatch(dock,/\.crew-mobile-dock-item\.active \.crew-mobile-dock-icon\{[^}]*animation:/);
 assert.match(chrome,/if\(active!==item\.id\)void import\("\.\.\/lib\/haptics"\)\.then\(\(\{haptics\}\)=>haptics\.tap\(\)\)/);
 assert.match(chrome,/icon\.classList\.add\("is-popping"\)/);
 assert.match(css,/box-shadow var\(--crew-motion-normal\) ease,border-color var\(--crew-motion-fast\) ease/);
 assert.match(css,/transform \.16s cubic-bezier\(\.34,1\.56,\.64,1\),box-shadow var\(--crew-motion-normal\) ease/);
 assert.match(css,/\.btn\):not\(:disabled\)\{transition:transform \.16s cubic-bezier\(\.34,1\.56,\.64,1\),box-shadow 240ms ease,border-color 240ms ease,background-color 240ms ease\}/);
 assert.match(css,/\.fortune-selectable\)\{transition:transform \.16s cubic-bezier\(\.34,1\.56,\.64,1\),box-shadow var\(--crew-motion-fast\),border-color var\(--crew-motion-fast\)\}/);
 assert.doesNotMatch(css,/learn-(?:study|practice)-card\):active\{transform:scale\(\.97\)\}/);
 const learnCss=read("web-spa/src/pages/learnHub.css");assert.match(learnCss,/transition:transform \.16s cubic-bezier\(\.34,1\.56,\.64,1\),background-color 140ms ease/);assert.match(learnCss,/:active\{transform:scale\(\.97\)\}/);assert.doesNotMatch(learnCss,/scale:\.975/);
 assert.match(haptics,/navigator\.vibrate\(duration\)/);assert.match(haptics,/tap:\(\)=>vibrate\(5\),success:\(\)=>vibrate\(12\)/);
 const header=read("web-spa/src/components/HeaderControls.tsx");assert.match(header,/const PageShareButton=lazy\(\(\)=>import\("\.\/PageShareButton"\)/);assert.match(header,/<Suspense fallback=\{null\}><PageShareButton/);
 assert.match(photo,/haptics\.success\(\);setDraft/);
});

test("learn page stays structurally unchanged because it has no say/study/practice switch control",()=>{
 const learn=read("web-spa/src/pages/LearnSectionPage.tsx");
 assert.match(learn,/className="learn-say-group"/);assert.match(learn,/className="learn-study-group"/);assert.match(learn,/className="learn-practice-group"/);
 assert.doesNotMatch(learn,/aria-selected|role="tablist"/);
});
