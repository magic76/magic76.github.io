import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {MemoryRouter} from "react-router-dom";
import i18n from "i18next";
import {I18nextProvider,initReactI18next} from "react-i18next";
import {createServer} from "vite";

const server=await createServer({configFile:false,define:{__CREW_BUILD_INFO__:JSON.stringify({})},server:{middlewareMode:true},appType:"custom",logLevel:"silent"});
const {LearnDailyMilestonesView}=await server.ssrLoadModule("/web-spa/src/pages/LearnDailyMilestones.tsx");
await i18n.use(initReactI18next).init({lng:"en",fallbackLng:"en",resources:{en:{teacher:{learnDailyMilestones:{title:"Milestones",warmup:"Warm-up",goal:"Goal",bonus:"Bonus",minutes:"Today {{count}}",streak:"Streak {{count}}",start:"Start",continue:"Continue",change:"Change",bonusAction:"Go bonus",bonusDone:"Bonus done",goalDone:"Goal done",warmupHint:"Warm up",topicHint:"Three minutes",topicChat:"Free chat"},learnStart:{coffee:"Coffee",readTitle:"Read",ramen:"Ramen"}}}},interpolation:{escapeValue:false}});
const initial={practiceSeconds:0,learnerTurns:0,warmup:false,goal:false,bonus:false,streak:0};
function render(progress=initial,target="英文",option=0,personalized=null){
 const props={target,continuation:null,personalized,conversationHref:"/teacher/live",conversationState:{learnAvatarBridge:"emma"},openFocus:()=>{},progress,option,changeOption:()=>{}};
 return renderToStaticMarkup(React.createElement(I18nextProvider,{i18n},React.createElement(MemoryRouter,null,React.createElement(LearnDailyMilestonesView,props))));
}
test.after(async()=>{await server.close()});
test("rendered milestones guide warmup, continued practice and completion",()=>{
 const warmup=render();assert.match(warmup,/>Start<\/button>/);assert.doesNotMatch(warmup,/>Change<\/button>/);
 const inProgress=render({...initial,practiceSeconds:120,warmup:true});assert.match(inProgress,/>Continue<\/a>/);assert.match(inProgress,/>Change<\/button>/);assert.match(inProgress,/Coffee/);assert.equal((inProgress.match(/class="is-done"/g)||[]).length,1);
 const reached=render({...initial,practiceSeconds:300,warmup:true,goal:true,streak:2});assert.match(reached,/Goal done/);assert.match(reached,/Streak 2/);assert.match(reached,/>Go bonus<\/a>/);
 const bonus=render({...initial,practiceSeconds:600,warmup:true,goal:true,bonus:true,streak:2});assert.match(bonus,/Bonus done/);assert.doesNotMatch(bonus,/>Go bonus<\/a>/);assert.equal((bonus.match(/class="is-done"/g)||[]).length,3);
});
test("non-English warmup goes to pronunciation and changing topic selects teacher conversation",()=>{
 const ja=render(initial,"日文");assert.match(ja,/href="\/teacher\/pronunciation"/);assert.doesNotMatch(ja,/>Start<\/button>/);
 const progress={...initial,practiceSeconds:120,warmup:true};
 assert.match(render(progress,"日文",0),/href="\/teacher\/japanese\/ramen"/);
 const changed=render(progress,"日文",1);assert.match(changed,/Free chat/);assert.match(changed,/href="\/teacher\/live"/);
});

test("assessed English recommendation uses the same personalized plan and preserves the free-chat alternative",()=>{
 const progress={...initial,practiceSeconds:120,warmup:true};
 const lesson={href:"/teacher/live?lesson=grammar_b2_complex&plan=1",title:"Advanced expressions",review:false};
 const recommended=render(progress,"英文",0,lesson);
 assert.match(recommended,/Advanced expressions/);assert.match(recommended,/href="\/teacher\/live\?lesson=grammar_b2_complex&amp;plan=1"/);
 const alternate=render(progress,"英文",1,lesson);assert.match(alternate,/Free chat/);assert.match(alternate,/href="\/teacher\/live"/);
 const japanese=render(progress,"日文",0,lesson);assert.match(japanese,/href="\/teacher\/japanese\/ramen"/);assert.doesNotMatch(japanese,/Advanced expressions/);
});
