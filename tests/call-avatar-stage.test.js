const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const source="web-spa/src";
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(path.join(dir,entry.name)):[path.join(dir,entry.name)]);}
test("call source has no animated portrait implementation or asset references",()=>{
 const forbidden=/CallAvatarStage|CallAnimatedPortrait|assets\/characters/;
 for(const file of files(source).filter(file=>/\.(?:[cm]?[jt]sx?)$/.test(file)))assert.doesNotMatch(fs.readFileSync(file,"utf8"),forbidden,file+" retains animated avatar code");
});
test("teacher and friend call portraits use the existing static photo components",()=>{
 const teacher=fs.readFileSync("web-spa/src/teacher/TeacherCallHeaderButtons.tsx","utf8");
 const friend=fs.readFileSync("web-spa/src/friends/FriendCallAvatar.tsx","utf8");
 assert.match(teacher,/<TeacherAvatar profile=\{profile\} decorative\/>/);
 assert.match(teacher,/<TeacherMovablePhoto profile=\{profile\} onClose=\{close\}\/>/);
 assert.match(friend,/<FriendAvatar friend=\{friend\} image=\{scenePortrait\}\/>/);
 assert.match(friend,/state==="speaking"\?"speaking":""/);
});
