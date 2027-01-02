import test from "node:test";
import assert from "node:assert/strict";
import {createElement as h} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {MemoryRouter} from "react-router-dom";
import {createServer} from "vite";

test("take renders the article hook, distinct duck reactions and an honest recording handoff",async t=>{
 const vite=await createServer({configFile:"vite.web.config.ts",server:{middlewareMode:true,watch:null},appType:"custom",logLevel:"error"});
 t.after(()=>vite.close());
 const {lessons}=await vite.ssrLoadModule("/src/teacher/lessonLandings.ts");
 const {LessonStage}=await vite.ssrLoadModule("/src/teacher/LessonLanding.tsx");
 const lesson=lessons.find(item=>item.slug==="take");
 const render=props=>renderToStaticMarkup(h(MemoryRouter,null,h(LessonStage,{
  lesson,step:"quiz",choice:0,access:"guest",qa:false,...props
 })));
 const quiz=render({});
 assert.ok(lesson.hook&&quiz.includes(lesson.hook)&&quiz.indexOf(lesson.hook)<quiz.indexOf(lesson.prompt));
 assert.match(render({lesson:{...lesson,hook:"另一篇文章的開場"}}),/另一篇文章的開場/);
 assert.doesNotMatch(quiz,/berry-|登入後開始說/);
 for(const [choice,reaction] of lesson.reactions.entries()){
  const reveal=render({step:"reveal",choice});
  assert.ok(reveal.includes(reaction));
  assert.match(reveal,choice===lesson.answer?
   /<img class="landing-cheer"[^>]+berry-celebrate\.webp/:
   /<img class="landing-think"[^>]+berry-think\.webp/);
 }
 const guest=render({step:"speak"});
 assert.match(guest,/<button>登入後開始說<\/button>/);
 assert.match(guest,/登入後會回到這一句，再按「開始說」錄音/);
 for(const html of [guest,render({step:"speak",access:"checking"})]){
  assert.doesNotMatch(html,/無法確認登入狀態|錄音只留在這台裝置/);
 }
 assert.match(render({step:"speak",access:"member"}),/錄音只留在這台裝置/);
 assert.match(render({step:"speak",qa:true}),/QA 模擬/);
});
