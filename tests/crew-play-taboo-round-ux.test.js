const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const game=name=>fs.readFileSync(path.join(root,"web-spa/src/games",name),"utf8");

const src=name=>fs.readFileSync(path.join(root,name),"utf8");

test("Taboo route redirects to /games while tabooEngine and timer CSS invariants remain intact",()=>{
 const app=src("web-spa/src/App.tsx");
 assert.match(app,/<Route path="\/games\/taboo" element=\{<Navigate to="\/games" replace\/>\}\/>/);
 const engine=game("tabooEngine.ts");
 assert.match(engine,/export function drawTabooBag/);
 assert.match(engine,/export function tabooViolation/);
 assert.match(engine,/export function matchTabooGuess/);
 assert.match(engine,/export function friendGuesses/);
 const css=game("miniGames.css");
 assert.match(css,/\.crew-taboo-timer-line \.sr-only\{/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
