const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const chat=read("web-spa/src/souls/SoulChat.tsx");

test("Live controls, guest trial, interrupts and live text share the same dock",()=>{
 assert.match(chat,/<div className="souls-live-console">/);
 assert.match(chat,/<LiveControls live=\{live\} compact=\{active\} prominentInterrupt\/>/);
 assert.match(chat,/<GuestLiveStarter role="friend"/);
 assert.match(chat,/guest&&live\.state!=="ended"&&live\.state!=="error"/);
 assert.match(chat,/scene&&<form className="souls-live-input souls-live-composer"/);
 assert.match(chat,/onSubmit=\{send\}/);
 assert.match(chat,/live\.sendText\(value\)/);
 assert.match(chat,/live\.interrupt\(\)/);
 assert.match(chat,/scene\?<details className="souls-chat-history"/);
 assert.match(chat,/onOutputLevel:level=>onAudioLevel\?\.\(level\)/);
 assert.match(chat,/ready\?"LIVE"/,"do not claim a session is LIVE while only connecting");
});
