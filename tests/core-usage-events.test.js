const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const quoted=s=>[...s.matchAll(/["']([a-z][a-z0-9_]+)["']/g)].map(m=>m[1]).sort();
test("effective interaction contract stays aligned across client, report and dashboard",()=>{
 const client=read("web-spa/src/analytics/usage.ts"),report=read("functions/api/usage/report.ts"),dashboard=read("web-spa/src/analytics/usageDashboardDefinitions.ts");
 const c=quoted(client.match(/const effectiveEvents=new Set<UsageEvent>\(\[([^\]]+)\]/)[1]);
 const r=quoted(report.match(/const activeEvents="([^"]+)"/)[1]);
 const d=quoted(dashboard.match(/id:"all",label:"所有有效互動",events:\[([^\]]+)\]/)[1]);
 assert.deepEqual(c,r);assert.deepEqual(c,d);assert.ok(c.includes("text_chat_exchange"));assert.ok(c.includes("pronunciation_exchange"));assert.ok(c.includes("ai_talk_exchange"));assert.ok(c.includes("self_study_completed"));assert.ok(!c.includes("guest_trial_connected"));assert.ok(!c.includes("guide_cta_click"));
 const retired=quoted(client.match(/const retiredEvents=new Set<UsageEvent>\(\[([^\]]+)\]/)[1]);
 assert.deepEqual(c.filter(event=>retired.includes(event)),[],"retired events must never count as effective interactions");
 for(const event of ["timeline_view","timeline_conversation_start","timeline_user_spoke","timeline_ai_replied","timeline_conversation","timeline_session_end","town_enter","town_interaction","town_chat_click","town_3d_fallback"]){assert.ok(retired.includes(event),event);assert.ok(!c.includes(event),event)}
 assert.match(report,/GROUP BY event LIMIT 1000/);
});
test("historical event vocabulary stays intact while obsolete emissions stop",()=>{
 const client=read("web-spa/src/analytics/usage.ts");assert.match(client,/retiredEvents\.has\(event\)\|\|!allowed\(\)/);assert.match(client,/const retiredEvents=.*"home_friend_chat".*"menu_open"/);
});
test("text chat and dual AI require successful reply milestones",()=>{
 const text=read("web-spa/src/live/TextChatPanel.tsx"),talk=read("web-spa/src/labs/AiTalkLab.tsx");assert.match(text,/setMessages\(complete\);\s*if\(usageExchangeScope/);assert.match(talk,/responded\.size===2\)trackUsageEvent\("ai_talk_exchange"\)/);
});

test("article practice CTAs track fixed source details and dashboard groups the event under learning",()=>{
 const guide=read("web-spa/src/guides/GuidePage.tsx"),dashboard=read("web-spa/src/analytics/usageDashboardDefinitions.ts");
 assert.match(guide,/const slug=guideSlugs\.find\(item=>item===routeSlug\)/);
 assert.match(guide,/if\(!guide\|\|!slug\)return/);
 assert.match(guide,/const trackPractice=\(\)=>\{if\(slug!=="english-phrasal-verbs"\)trackUsageEvent\("guide_cta_click",slug\)\}/);
 assert.equal((guide.match(/to=\{practiceTarget\} onClick=\{trackPractice\}/g)||[]).length,1);
 assert.match(read("web-spa/src/briefing/BriefingDetailPage.tsx"),/trackUsageEvent\("guide_cta_click","briefing"\)/);
 assert.match(dashboard,/guide_cta_click:"指南 CTA 前往練習"/);
 assert.ok(quoted(dashboard.match(/id:"learning",label:"學習",events:\[([^\]]+)\]/)[1]).includes("guide_cta_click"));
});
