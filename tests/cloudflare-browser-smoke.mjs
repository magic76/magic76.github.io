/**
 * Cloudflare Pages smoke test against the actual production dist, in Chromium.
 * CI installs Playwright without adding it to the deployed application bundle.
 */
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {setTimeout as sleep} from "node:timers/promises";
import {readFileSync} from "node:fs";
import {mkdir,rename} from "node:fs/promises";
import {chromium} from "playwright";
import {verifyFortuneReader} from "./fortune-reader-browser-check.mjs";

const origin="http://127.0.0.1:4179";
const routes=["/","/teacher/","/story/","/fortune/","/research/","/games/","/en/","/en/teacher/","/en/story/","/en/fortune/","/en/research/","/en/games/","/ja/","/ja/teacher/"];

// Read the actual composited screenshot, rather than the declared background:
// a sibling copy scrim once darkened this CTA even though CSS still said #f5eee6.
// Chromium decodes its own PNG in-browser, so no screenshot/PNG dependency is needed.
async function assertPortalCtaPixels(page,label){
 const button=page.locator(".crew-portal-cta");
 await page.mouse.move(0,0); // Keep hover transforms/shadows out of this pixel check.
 await page.waitForTimeout(220); // Let any prior 200ms hover transition finish before capturing.
 await button.scrollIntoViewIfNeeded();
 // Capture the element after Playwright settles animations/scrolling, then use PNG-local
 // coordinates. A stale offscreen page boundingBox can no longer create an empty clip.
 const png=await button.screenshot({type:"png",animations:"disabled",scale:"css"});
 const picture=await page.evaluate(async encoded=>{
  const bytes=Uint8Array.from(atob(encoded),character=>character.charCodeAt(0));
  const image=await createImageBitmap(new Blob([bytes],{type:"image/png"}));
  const canvas=new OffscreenCanvas(image.width,image.height),ctx=canvas.getContext("2d");
  ctx.drawImage(image,0,0);image.close();
  const samples=[
   {name:"left center",x:12,y:Math.round(canvas.height/2)-1},
   {name:"right center",x:canvas.width-15,y:Math.round(canvas.height/2)-1},
   {name:"top center",x:Math.round(canvas.width/2)-1,y:6}
  ];
  return {width:canvas.width,height:canvas.height,samples:samples.map(sample=>({
   name:sample.name,pixels:Array.from(ctx.getImageData(sample.x,sample.y,3,3).data)
  }))};
 },png.toString("base64"));
 assert.ok(picture.width>=44&&picture.height>=44,"Visible CTA for "+label);
 assert.equal(picture.samples.length,3,"Three interior CTA regions for "+label);
 for(const sample of picture.samples){
  assert.equal(sample.pixels.length,36,"Complete 3x3 CTA region for "+label+" at "+sample.name);
  for(let at=0;at<sample.pixels.length;at+=4)
   assert.deepEqual(sample.pixels.slice(at,at+4),[245,238,230,255],label+" CTA must paint solid #f5eee6 at "+sample.name);
 }
}

// Resizes and Playwright clicks can scroll controls into view. First-screen
// geometry must always be measured from the same settled, top-of-page origin.
async function restorePortalFirstScreen(page){
 await page.evaluate(()=>window.scrollTo({top:0,left:0,behavior:"instant"}));
 await page.waitForTimeout(50);
 await page.waitForFunction(()=>window.scrollX===0&&window.scrollY===0,null,{timeout:1500});
}

// Check the CSS-selected stage in the real rendered page, before any scrolling.
// Text ranges catch clipped glyphs and label collisions that element boxes miss.
async function assertPortalStageLayout(page,width,height,label){
 const metric=await page.evaluate(()=>{
  const hero=document.querySelector(".crew-home-portal"),content=hero.querySelector(".crew-portal-content");
  const heading=hero.querySelector("h1"),kickers=[...hero.querySelectorAll(".crew-portal-kicker")];
  const rect=element=>{const r=element.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
  const textRects=element=>{
   const result=[],walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
   for(let node=walker.nextNode();node;node=walker.nextNode()){
    if(!node.textContent.trim())continue;
    const range=document.createRange();range.selectNodeContents(node);
    for(const r of range.getClientRects())if(r.width&&r.height)result.push({left:r.left,right:r.right,top:r.top,bottom:r.bottom});
   }
   return result;
  };
  const heroRect=rect(hero),style=getComputedStyle(hero);
  const stageScaleW=Number.parseFloat(style.getPropertyValue("--portal-stage-scale-w"));
  const stageScaleH=Number.parseFloat(style.getPropertyValue("--portal-stage-scale-h"));
  const stageEnvelope=Number.parseFloat(style.getPropertyValue("--portal-copy-ring-envelope"));
  const stageRadius=Math.min(heroRect.width*stageScaleW,heroRect.height*stageScaleH);
  const stageLeft=heroRect.left+heroRect.width*Number.parseFloat(style.getPropertyValue("--portal-stage-x"))-stageRadius*stageEnvelope;
  const copy=[...hero.querySelectorAll(".crew-portal-intro,h1,.crew-portal-description,.crew-portal-cta,.crew-portal-remaining")].flatMap(textRects);
  return {hero:heroRect,content:rect(content),contentPosition:getComputedStyle(content).position,
   locale:hero.lang||document.documentElement.lang,headingFont:Number.parseFloat(getComputedStyle(heading).fontSize),
   heading:rect(heading),headingText:textRects(heading),headingOverflow:heading.scrollWidth>heading.clientWidth+1,
   cta:rect(hero.querySelector(".crew-portal-cta")),ctaOverflow:hero.querySelector(".crew-portal-cta").scrollWidth>hero.querySelector(".crew-portal-cta").clientWidth+1,
   kickerCount:kickers.length,kicker:kickers.length===1?rect(kickers[0]):null,copy,
   stage:{split:Number(style.getPropertyValue("--portal-stage-split")),
    scaleW:stageScaleW,scaleH:stageScaleH,radius:stageRadius,envelope:stageEnvelope,left:stageLeft,
    x:heroRect.left+heroRect.width*Number(style.getPropertyValue("--portal-stage-x")),
    y:heroRect.top+heroRect.height*Number(style.getPropertyValue("--portal-stage-y"))},
   introDisplay:getComputedStyle(hero.querySelector(".crew-portal-intro")).display,
   descriptionDisplay:getComputedStyle(hero.querySelector(".crew-portal-description")).display,
   navTop:document.querySelector(".global-nav").getBoundingClientRect().top,
   navHeightToken:Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")),
   safeBottom:Number.parseFloat(getComputedStyle(document.querySelector(".global-nav")).paddingBottom)||0,
   shortsTop:document.querySelector(".crew-home-shorts").getBoundingClientRect().top};
 });
 const details=label+": "+JSON.stringify(metric);
 assert.equal(metric.contentPosition,"relative","Content keeps a flow-based layout "+details);
 assert.equal(metric.kickerCount,1,"One kicker element, never duplicated "+details);
 assert.ok(!metric.headingOverflow&&!metric.ctaOverflow,"Heading and CTA fit their columns "+details);
 assert.ok(metric.headingText.length>0,"Heading has visible glyphs "+details);
 for(const rect of metric.headingText)
  assert.ok(rect.left>=metric.hero.left-1&&rect.right<=metric.hero.right+1&&rect.top>=metric.hero.top-1&&rect.bottom<=metric.hero.bottom+1,"Heading glyphs are not clipped by the hero "+details);
 const compact=width>=560&&width>height&&height<=500;
 const split=width>=1100||(width>=760&&width>height&&height>=501)||compact;
 if(split){
  assert.equal(metric.stage.split,1,"Split stage selected by CSS "+details);
  assert.ok(metric.content.left<width*.5&&metric.heading.left<width*.5,"Copy column stays on the left "+details);
  assert.ok(metric.stage.x>width*.5&&metric.stage.x>metric.heading.right,"Stage center stays right of the copy column "+details);
  assert.ok(Math.abs(metric.stage.x-width*.70)<=width*.02+1,"Stage uses the approved right-side center "+details);
  assert.ok(Math.abs((metric.kicker.left+metric.kicker.right)/2-metric.stage.x)<=2&&Math.abs((metric.kicker.top+metric.kicker.bottom)/2-metric.stage.y)<=2,"Single kicker stays at the stage center "+details);
  for(const rect of metric.copy)
   assert.ok(rect.right<=metric.kicker.left||rect.left>=metric.kicker.right||rect.bottom<=metric.kicker.top||rect.top>=metric.kicker.bottom,"Stage label does not overlap copy glyphs "+details);
 }
 // Group glyph rectangles by their line tops; the Georgia accent can sit a
 // few pixels above the surrounding font without being a separate text line.
 if(split&&width>=1100&&!compact){
  assert.ok([metric.stage.scaleW,metric.stage.scaleH,metric.stage.radius,metric.stage.envelope,metric.stage.left].every(value=>Number.isFinite(value)&&value>0),"Desktop stage boundary requires finite positive CSS geometry "+details);
  assert.ok(metric.heading.right<=metric.stage.left+8,"Desktop heading stays before the stage's left boundary "+details);
  const lines=[];
  for(const glyph of [...metric.headingText].sort((a,b)=>a.top-b.top)){
   let line=lines.find(item=>Math.abs(item.top-glyph.top)<=Math.max(8,metric.headingFont*.3));
   if(!line){line={top:glyph.top,left:glyph.left,right:glyph.right};lines.push(line)}
   else{line.left=Math.min(line.left,glyph.left);line.right=Math.max(line.right,glyph.right)}
  }
  const cjk=/^(?:zh(?:-|$)|ja(?:-|$)|ko(?:-|$))/i.test(metric.locale);
  if(cjk)assert.equal(lines.length,2,"CJK heading keeps exactly the two designed lines "+details);
  assert.ok(lines.length<=(width>=1280?3:4),"Desktop heading line budget "+details);
  const widest=Math.max(...lines.map(line=>line.right-line.left)),last=lines.at(-1);
  assert.ok(last.right-last.left+1>=widest*.35,"Balanced heading has no orphan last line "+details);
 }
 if(compact){
  assert.equal(metric.introDisplay,"none","Compact landscape hides the intro "+details);
  assert.equal(metric.descriptionDisplay,"none","Compact landscape hides the description "+details);
  assert.ok(Math.abs(metric.hero.height-(height-58-metric.navHeightToken-metric.safeBottom))<=1,"Compact hero uses the visible-area height without a portrait floor "+details);
  assert.ok(metric.cta.top>=58&&metric.cta.bottom<=metric.navTop,"Compact CTA stays above nav "+details);
 }
 const firstScreenEnd=width<1100?metric.navTop:height;
 assert.ok(metric.shortsTop>=firstScreenEnd-1,"Shorts never peek into the first screen "+details);
}

async function captureCrewVisualQA(browser){
 const folder="artifacts/crew-visual-qa";
 await mkdir(folder,{recursive:true});
 const routes=[{path:"/",id:"home"},{path:"/chat/",id:"chat"},{path:"/learn/",id:"learn"},{path:"/explore/",id:"explore"}];
 for(const width of [390,430,1440]){
  for(const route of routes){
   const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1});
   await context.addInitScript(()=>localStorage.setItem("crew_onboarding_web_v1","existing"));
   try{
    for(const version of ["before","after"]){
     const host=version==="before"?"https://www.3sssi.com":origin;
     const page=await context.newPage();
     try{
      const response=await page.goto(host+route.path,{waitUntil:"domcontentloaded",timeout:16000});
      assert.equal(response?.status(),200);
      await page.locator("main").first().waitFor({state:"visible",timeout:10000});
      await page.waitForTimeout(240);
      await page.screenshot({path:folder+"/"+version+"-"+route.id+"-"+width+".jpg",type:"jpeg",quality:75,fullPage:true,animations:"disabled"});
      process.stdout.write("CAPTURE "+version+" "+route.id+" "+width+"px\\n");
     }catch(error){process.stdout.write("CAPTURE unavailable "+version+" "+route.id+" "+width+"px: "+String(error).slice(0,160)+"\\n");}
     finally{await page.close();}
    }
   }finally{await context.close();}
  }
 }
 // Two short real browser recordings with explicit manual interaction.
 for(const setup of [{id:"phone",width:390},{id:"desktop",width:1440}]){
  const context=await browser.newContext({
   viewport:{width:setup.width,height:900},isMobile:setup.width<500,hasTouch:setup.width<500,
   deviceScaleFactor:1,recordVideo:{dir:folder,size:{width:setup.width,height:900}}
  });
  await context.addInitScript(()=>localStorage.setItem("crew_onboarding_web_v1","existing"));
  const page=await context.newPage();
  const video=page.video();
  try{
   await page.goto(origin+"/chat/",{waitUntil:"domcontentloaded",timeout:20000});
   await page.locator(".crew-section-carousel-actions button").last().waitFor({state:"visible",timeout:12000});
   await page.locator(".crew-section-carousel-actions button").last().click();
   await page.waitForTimeout(350);
   await page.locator(".crew-section-carousel-actions button").last().click();
   await page.waitForTimeout(350);
   await page.goto(origin+"/",{waitUntil:"domcontentloaded",timeout:20000});
   await page.locator(".crew-portal-cta").waitFor({state:"visible",timeout:12000});
   await page.locator('.crew-portal-tab[data-mode="learn"]').click();
   await page.waitForTimeout(350);
   await page.locator('.crew-portal-tab[data-mode="fortune"]').click();
   await page.waitForTimeout(350);
  }catch(error){process.stdout.write("VIDEO QA partial "+setup.id+": "+String(error).slice(0,140)+"\\n");}
  finally{
   await context.close();
   if(video){try{await rename(await video.path(),folder+"/motion-"+setup.id+".webm")}catch(error){process.stdout.write("VIDEO unavailable "+String(error).slice(0,120)+"\\n");}}
  }
 }
 // Reduced-motion behavior is checked in an actual Chromium media-emulation context.
 const reduce=await browser.newContext({viewport:{width:390,height:900},reducedMotion:"reduce",isMobile:true,hasTouch:true});
 await reduce.addInitScript(()=>localStorage.setItem("crew_onboarding_web_v1","existing"));
 const reducedPage=await reduce.newPage();
 try{
  await reducedPage.goto(origin+"/chat/",{waitUntil:"domcontentloaded",timeout:20000});
  await reducedPage.locator(".crew-section-friend").first().waitFor({state:"visible",timeout:12000});
  const state=await reducedPage.locator(".crew-section-friend").first().evaluate(el=>({
   reduced:matchMedia("(prefers-reduced-motion: reduce)").matches,
   duration:getComputedStyle(el).transitionDuration
  }));
  assert.ok(state.reduced,"Browser must emulate reduced-motion setting");
  assert.ok(state.duration.split(",").every(value=>parseFloat(value)<0.001),"Friend card transitions must be effectively static in reduced-motion mode: "+state.duration);
  process.stdout.write("PASS reduced-motion static friend cards\\n");

  // Mobile /chat should expose exactly three full portraits, not one large card and a peek.
  for(const width of [360,390,430]){
   await reducedPage.setViewportSize({width,height:844});
   const layout=await reducedPage.locator(".crew-section-people-strip").evaluate(strip=>{
    strip.scrollLeft=0;
    const bounds=strip.getBoundingClientRect();
    const cards=[...strip.querySelectorAll(".crew-section-friend")].map(card=>{
     const rect=card.getBoundingClientRect();
     const photo=card.querySelector(".crew-section-friend-photo").getBoundingClientRect(),copy=card.querySelector(".crew-section-friend-copy").getBoundingClientRect();
     return {left:rect.left,right:rect.right,width:rect.width,height:rect.height,href:card.getAttribute("href"),photoHeight:photo.height,photoBottom:photo.bottom,copyTop:copy.top,copyBottom:copy.bottom,bottom:rect.bottom};
    });
    return {cards,left:bounds.left,right:bounds.right,clientWidth:strip.clientWidth,scrollWidth:strip.scrollWidth};
   });
   assert.equal(layout.cards.length,6,width+"px: preserve six featured friends");
   assert.equal(layout.cards.filter(card=>card.left>=layout.left-1&&card.right<=layout.right+1).length,3,width+"px: three full visible portraits");
   assert.ok(layout.cards.slice(0,3).every(card=>Math.abs(card.width/card.height-2/3)<.03&&card.height<230),width+"px: compact portrait ratio");
   assert.ok(layout.cards.every(card=>card.photoHeight>=card.height*.55&&card.photoBottom<=card.copyTop+1&&card.copyBottom<=card.bottom+1),width+"px: portrait and copy occupy separate visible regions");
   assert.ok(layout.scrollWidth>layout.clientWidth,width+"px: preserve horizontal browsing");
   assert.ok(layout.cards.every(card=>card.href?.startsWith("/friend/live?id=")),width+"px: each entire card opens chat");
  }
  process.stdout.write("PASS mobile chat three visible portraits at 360/390/430px\n");
 }finally{await reduce.close();}
 const desktop=await browser.newContext({viewport:{width:1440,height:900}});
 await desktop.addInitScript(()=>localStorage.setItem("crew_onboarding_web_v1","existing"));
 try{
  const page=await desktop.newPage();
  await page.goto(origin+"/chat/",{waitUntil:"domcontentloaded",timeout:20000});
  await page.locator(".crew-section-friend").first().waitFor({state:"visible",timeout:12000});
  const cards=await page.locator(".crew-section-friend").evaluateAll(elements=>elements.map(card=>{
   const rect=card.getBoundingClientRect(),photo=card.querySelector(".crew-section-friend-photo").getBoundingClientRect(),copy=card.querySelector(".crew-section-friend-copy").getBoundingClientRect();
   return {height:rect.height,bottom:rect.bottom,photoHeight:photo.height,photoBottom:photo.bottom,copyTop:copy.top,copyBottom:copy.bottom};
  }));
  assert.equal(cards.length,6,"desktop retains six featured friends");
  assert.ok(cards.every(card=>card.photoHeight>=card.height*.55&&card.photoBottom<=card.copyTop+1&&card.copyBottom<=card.bottom+1),"desktop: portrait and copy occupy separate visible regions");
  process.stdout.write("PASS desktop chat separate portraits and copy\n");
 }finally{await desktop.close();}
}


// CSS collision regression: learn, vocabulary, and course all use their full width.
async function verifyLearningResponsiveLayout(browser){
 for(const width of [360,390,430,1440]){
  const context=await browser.newContext({viewport:{width,height:width===360?800:width===430?932:844},isMobile:width<500,hasTouch:width<500});
  await context.addInitScript(()=>localStorage.setItem("crew_onboarding_web_v1","existing"));
  const page=await context.newPage();
  try{
   for(const [path,root,surface] of [
    ["/learn/",".crew-section-learn",".crew-learn-teacher-card"],
    ["/teacher/vocabulary/",".crew-learning-focus",".crew-learning-quiz"],
    ["/teacher/course/",".crew-learning-focus",".crew-course-resume"]
   ]){
    const response=await page.goto(origin+path,{waitUntil:"domcontentloaded",timeout:30000});
    assert.equal(response?.status(),200,path+" must load");
    await page.locator(surface).first().waitFor({state:"visible",timeout:15000});
    const geometry=await page.evaluate(({root,surface})=>{
     const shell=document.querySelector(root).getBoundingClientRect();
     const card=document.querySelector(surface).getBoundingClientRect();
     return {shell:shell.width,card:card.width,viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth};
    },{root,surface});
    assert.ok(geometry.shell>=250&&geometry.card>=geometry.shell*.9,path+" must not become a narrow column at "+width+": "+JSON.stringify(geometry));
    assert.ok(geometry.scroll<=geometry.viewport+2,path+" must not overflow at "+width+": "+JSON.stringify(geometry));
    if(path==="/learn/"){
     const progress=page.locator(".crew-learn-progress-trigger"),dialog=page.locator("dialog.crew-quick-dialog");
     assert.equal(await dialog.count(),0);
     await progress.click();
     await dialog.waitFor({state:"visible"});
     assert.equal(await dialog.evaluate(el=>el.open),true);
     const textWidth=await page.locator(".crew-section-focus-card-content").evaluate(el=>el.getBoundingClientRect().width);
     await dialog.locator(".crew-quick-dialog-close").click();
     await dialog.waitFor({state:"detached"});
     assert.equal(await progress.evaluate(el=>document.activeElement===el),true);
     assert.ok(textWidth>(width<500?160:280),"Learn heading must remain readable at "+width);
     const start=await page.locator(".crew-learn-teacher-start").evaluate(el=>{
      const svg=el.querySelector(":scope > svg"),rect=svg.getBoundingClientRect(),style=getComputedStyle(svg),button=el.getBoundingClientRect();
      return {width:rect.width,height:rect.height,buttonHeight:button.height,fill:style.fill,stroke:style.stroke,color:getComputedStyle(el).color,icons:el.querySelectorAll("svg").length,copyWidth:el.querySelector(".crew-learn-teacher-start-copy").getBoundingClientRect().width,buttonWidth:button.width};
     });
     assert.ok(Math.abs(start.width-20)<1&&Math.abs(start.height-20)<1,"speaking microphone must stay 20px at "+width);
     assert.equal(start.fill,"none");assert.equal(start.stroke,start.color);
     assert.equal(start.icons,1,"Primary teacher action has only the microphone");
     assert.ok(start.copyWidth>0&&start.copyWidth+start.width<=start.buttonWidth,"Teacher action text fits beside microphone at "+width);
     const portrait=await page.locator(".crew-learn-teacher-portrait").evaluate(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height,radius:getComputedStyle(el).borderTopLeftRadius};});
     assert.ok(Math.abs(portrait.width-portrait.height)<1&&portrait.radius==="12px","Teacher portrait stays square with rounded corners at "+width);
     assert.ok(start.buttonHeight>=44&&start.buttonHeight<=88,"speaking CTA must remain compact and touchable at "+width);
     const intro=await page.locator(".crew-learn-teacher-intro").evaluate(el=>{const a=el.querySelector(".crew-learn-teacher-portrait").getBoundingClientRect(),b=el.querySelector(".crew-learn-teacher-start").getBoundingClientRect();return {portraitRight:a.right,actionLeft:b.left,actionBottom:b.bottom};});
     assert.ok(intro.portraitRight<=intro.actionLeft+1,"Teacher portrait and action must not overlap at "+width);
     const missionBox=await page.locator(".crew-learn-start").boundingBox();
     assert.ok(intro.actionBottom<=missionBox.y+1,"Teacher action must precede mission at "+width);
     // Three clear groups; one English scenario entry and no duplicate footer.
     assert.equal(await page.locator(".crew-learn-tools > h2").count(),3);
     assert.equal(await page.locator(".crew-learn-secondary-links").count(),0);
     assert.equal(await page.locator('.crew-learn-tool[href$="/teacher/scenarios"]').count(),1);
     assert.equal(await page.locator('.crew-learn-teacher-shortcuts a[href$="/teacher/course"]').count(),0);
     assert.equal(await page.locator('.crew-learn-teacher-shortcuts a[href$="/teacher/live"]').count(),0);
     assert.equal(await page.locator(".crew-learn-teacher-start").count(),1);
     assert.equal(await page.locator(".crew-learn-teacher-free").count(),0);
     assert.equal(await page.locator(".crew-learn-three-minute").count(),0);
     const disclosure=page.locator(".crew-learn-all"),summary=disclosure.locator("summary");
     assert.equal(await disclosure.evaluate(el=>el.open),false);
     const mode=page.locator(".crew-learn-start-modes button"),visibleAction=page.locator(".crew-learn-start-panel:not([hidden]) .crew-learn-start-action");
     assert.equal(await visibleAction.count(),1);
     assert.equal(await page.locator(".crew-learn-teacher-card[data-mission] .crew-learn-start").count(),1);
     const primary=await visibleAction.boundingBox(),dock=await page.locator(".crew-mobile-dock").boundingBox();
     if(width<500&&dock)assert.ok(primary.y+primary.height<=dock.y+1,"primary mission CTA must not be obscured at "+width);
     const mainHref=await page.locator(".crew-learn-teacher-start").getAttribute("href");
     const before=await visibleAction.getAttribute("href");
     const scenes=page.locator(".crew-learn-start-panel:not([hidden]) .crew-learn-scene-strip");
     const sceneUrl=page.url();
     const sceneLayout=await scenes.evaluate(el=>{
      const art=el.querySelector(".crew-learn-scene-art"),next=el.querySelector(".crew-learn-scene-peek"),dots=el.querySelector(".crew-learn-scene-dots");
      const a=art.getBoundingClientRect(),b=next.getBoundingClientRect(),d=dots.getBoundingClientRect();
      return {artWidth:a.width,artHeight:a.height,artLeft:a.left,artTop:a.top,artBottom:a.bottom,nextWidth:b.width,nextHeight:b.height,nextLeft:b.left,nextTop:b.top,dotsTop:d.top,dotsWidth:d.width,dotsLeft:d.left,background:getComputedStyle(next).backgroundImage};
     });
     assert.equal(sceneLayout.background,"none","Scene switch must not render a second thumbnail");
     assert.ok(Math.abs(sceneLayout.artWidth-sceneLayout.nextWidth)<2&&Math.abs(sceneLayout.artHeight-sceneLayout.nextHeight)<2&&Math.abs(sceneLayout.artLeft-sceneLayout.nextLeft)<2&&Math.abs(sceneLayout.artTop-sceneLayout.nextTop)<2,"Scene art is one full tap target");
     assert.ok(sceneLayout.dotsTop>=sceneLayout.artBottom-1&&Math.abs(sceneLayout.dotsLeft+sceneLayout.dotsWidth/2-sceneLayout.artLeft-sceneLayout.artWidth/2)<2,"Scene dots are centered below the artwork");
     await scenes.locator(".crew-learn-scene-peek").click();
     assert.match(await visibleAction.getAttribute("href"),/travel_u1_l2$/);
     assert.equal(page.url(),sceneUrl,"selecting a scene must not navigate");
     await scenes.locator(".crew-learn-scene-peek").press("ArrowLeft");
     assert.equal(await visibleAction.getAttribute("href"),before);
     if(width<500){
      const art=scenes.locator(".crew-learn-scene-art");
      await art.dispatchEvent("pointerdown",{pointerType:"touch",clientX:140,clientY:100});
      await art.dispatchEvent("pointerup",{pointerType:"touch",clientX:40,clientY:110});
      assert.match(await visibleAction.getAttribute("href"),/travel_u1_l2$/);
      assert.equal(page.url(),sceneUrl,"swiping a scene must not navigate");
      await scenes.locator(".crew-learn-scene-peek").press("ArrowLeft");
     }
     await mode.nth(1).focus();await page.keyboard.press("Enter");
     assert.equal(await mode.nth(1).getAttribute("aria-pressed"),"true");
     assert.ok((await visibleAction.getAttribute("href")).endsWith("/teacher/pronunciation"));
     await page.emulateMedia({reducedMotion:"reduce"});
     await mode.nth(0).click();await mode.nth(1).click();
     assert.equal(await page.locator(".crew-learn-start-panel:not([hidden])").evaluate(el=>getComputedStyle(el).animationName),"none");
     await page.emulateMedia({reducedMotion:"no-preference"});
     await mode.nth(2).click();
     assert.ok((await visibleAction.getAttribute("href")).endsWith("/teacher/scenarios/cafe-order"));
     await visibleAction.click();
     await page.waitForURL(url=>url.pathname.endsWith("/teacher/scenarios/cafe-order"));
     const coffeeHint=page.locator("#crew-coffee-first-step"),fullPlay=page.locator(".crew-scenario-first-play");
     await coffeeHint.waitFor({state:"visible"});await fullPlay.waitFor({state:"visible"});
     assert.match(await coffeeHint.textContent(),/3/);
     const coffeeRect=await fullPlay.boundingBox();
     assert.ok(coffeeRect.y>=0&&coffeeRect.y+coffeeRect.height<=await page.evaluate(()=>innerHeight),"coffee first step in viewport");
     await fullPlay.click();
     const firstAnswer=page.locator(".crew-self-study-quiz .quiz-choice").first();
     await firstAnswer.click();
     await page.waitForFunction(()=>document.querySelector(".crew-self-study-quiz .quiz-choice.correct")||document.querySelector(".crew-self-study-heading .meta")?.textContent.includes("2 /"));
     await page.goBack();await page.locator(".crew-learn-start-panel:not([hidden]) .crew-learn-start-action").waitFor({state:"visible"});
     await page.waitForFunction(()=>document.querySelector('.crew-learn-start-modes button:nth-child(3)')?.getAttribute("aria-pressed")==="true");
     assert.ok((await visibleAction.getAttribute("href")).endsWith("/teacher/scenarios/cafe-order"));
     const targetSelect=page.locator(".crew-header-target select");
     await targetSelect.selectOption("日文");
     await page.waitForFunction(()=>document.querySelector('.crew-learn-start-panel:not([hidden]) a')?.getAttribute("href")?.endsWith("/teacher/japanese/ramen"));
     await scenes.locator(".crew-learn-scene-peek").click();
     assert.ok((await visibleAction.getAttribute("href")).endsWith("/teacher/japanese/restaurant"));
     await scenes.locator(".crew-learn-scene-peek").press("ArrowLeft");
     await mode.nth(1).click();
     assert.match(await page.locator(".crew-learn-start-panel:not([hidden]) .crew-learn-mission-example").textContent(),/これを一つお願いします。/);
     assert.ok((await visibleAction.getAttribute("href")).endsWith("/teacher/pronunciation"));
     await mode.nth(2).click();
     assert.ok((await visibleAction.getAttribute("href")).endsWith("/teacher/japanese/hira-1"));
     await visibleAction.click();await page.waitForURL(url=>url.pathname.endsWith("/teacher/japanese/hira-1"));
     const kanaHint=page.locator("#crew-kana-first-step"),firstExample=page.locator("[data-first-example] .crew-lesson-speech-button");
     await kanaHint.waitFor({state:"visible"});await firstExample.waitFor({state:"visible"});
     assert.match(await firstExample.getAttribute("aria-label"),/あさ/);
     const kanaRect=await firstExample.boundingBox();
     assert.ok(kanaRect.y>=0&&kanaRect.y+kanaRect.height<=await page.evaluate(()=>innerHeight),"kana first example in viewport");
     await firstExample.click();
     const nextLesson=page.locator('a.crew-learning-full-cta[href$="/teacher/japanese/hira-2"]');
     await nextLesson.click();await page.waitForURL(url=>url.pathname.endsWith("/teacher/japanese/hira-2"));
     assert.equal(await page.locator("#crew-kana-first-step").count(),0);
     await page.goBack();await page.waitForURL(url=>url.pathname.endsWith("/teacher/japanese/hira-1"));
     await page.goBack();await page.waitForFunction(()=>document.querySelector('.crew-learn-start-panel:not([hidden]) a')?.getAttribute("href")?.endsWith("/teacher/japanese/hira-1"));
     await targetSelect.selectOption("英文");
     await page.waitForFunction(()=>document.querySelector('.crew-learn-start-panel:not([hidden]) a')?.getAttribute("href")?.endsWith("/teacher/scenarios/cafe-order"));
     await mode.nth(0).click();
     assert.equal(await visibleAction.getAttribute("href"),before);
     assert.equal(await page.locator(".crew-learn-teacher-start").getAttribute("href"),mainHref);
     assert.ok((await summary.boundingBox()).height>=48);
     await summary.focus();await page.keyboard.press("Enter");
     assert.equal(await disclosure.evaluate(el=>el.open),true);
     assert.equal(await summary.evaluate(el=>document.activeElement===el),true);
     assert.notEqual(await summary.evaluate(el=>getComputedStyle(el).outlineStyle),"none");
     await page.keyboard.press("Space");
     assert.equal(await disclosure.evaluate(el=>el.open),false);
     await page.keyboard.press("Space");
     assert.equal(await disclosure.evaluate(el=>el.open),true);
     assert.equal(await disclosure.locator('a[href$="/teacher/pronunciation"],a[href$="/chat"]').count(),0);
     for(const route of ["/teacher/textbook","/lab/ai-talk","/teacher/reports"])assert.equal(await disclosure.locator('a[href$="'+route+'"]').count(),1);
     const activity=await page.locator(".crew-learn-teacher-shortcuts .crew-learn-tool").evaluateAll(elements=>elements.map(el=>{const r=el.getBoundingClientRect(),icon=el.querySelector(".crew-section-card-icon").getBoundingClientRect(),copy=el.querySelector(".crew-section-card-copy").getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,iconBottom:icon.bottom,copyTop:copy.top,copyRight:copy.right,copyBottom:copy.bottom,iconCenter:icon.left+icon.width/2,copyCenter:copy.left+copy.width/2,textAlign:getComputedStyle(el.querySelector(".crew-section-card-copy")).textAlign,iconWidth:icon.width,iconHeight:icon.height,svgWidth:el.querySelector(".crew-section-card-icon svg").getBoundingClientRect().width,shape:el.querySelector(".crew-section-card-icon svg").innerHTML};}));
     assert.equal(activity.length,2);
     assert.ok(activity.every(card=>Math.abs(card.iconCenter-(card.x+card.right)/2)<1&&Math.abs(card.copyCenter-(card.x+card.right)/2)<1&&card.textAlign==="center"),"AI activity icons and copy must be centered at "+width);
     assert.equal(new Set(activity.map(card=>card.shape)).size,2,"Each AI activity must have a distinct icon");
     assert.ok(activity.every(card=>Math.abs(card.iconWidth-40)<1&&Math.abs(card.iconHeight-40)<1&&Math.abs(card.svgWidth-26)<1),"AI activity icon badges must be consistent at "+width);
     assert.ok(activity.every(card=>card.iconBottom<=card.copyTop+1&&card.copyRight<=card.right+1&&card.copyBottom<=card.bottom+1),"AI activity content must fit at "+width);
     assert.ok(Math.abs(activity[0].y-activity[1].y)<2&&activity[1].x>activity[0].x,"Retained AI activities must share one row");
     const cards=await page.locator(".crew-learn-tool-grid .crew-learn-tool").evaluateAll(elements=>elements.map(el=>{
      const icon=el.querySelector(".crew-section-card-icon"),copy=el.querySelector(".crew-section-card-copy");
      const a=icon.getBoundingClientRect(),b=copy.getBoundingClientRect(),c=el.getBoundingClientRect();
      return {iconRight:a.right,iconBottom:a.bottom,copyLeft:b.left,copyTop:b.top,copyRight:b.right,copyBottom:b.bottom,cardLeft:c.left,cardTop:c.top,cardRight:c.right,cardBottom:c.bottom,svgCount:el.querySelectorAll("svg").length,shape:icon.querySelector("svg").innerHTML};
     }));
     assert.equal(cards.length,8);
     assert.equal(new Set(cards.map(card=>card.shape)).size,8);
     assert.ok(cards.every(card=>(card.iconRight<=card.copyLeft+1||card.iconBottom<=card.copyTop+1)&&card.copyRight<=card.cardRight+1&&card.copyLeft>=card.cardLeft-1&&card.copyBottom<=card.cardBottom+1&&card.svgCount===1),"Material cards must not overlap at "+width);
     if(width>=360&&width<=700)assert.ok(Math.abs(cards[0].cardTop-cards[1].cardTop)<2&&cards[1].cardLeft>cards[0].cardLeft,"Material cards must share two columns at "+width);
    }
    if(path==="/teacher/vocabulary/"){
     const positions=await page.locator(".crew-learning-question .quiz-choice").evaluateAll(elements=>elements.map(el=>el.getBoundingClientRect().top));
     assert.equal(positions.length,3,"Vocabulary must show three answers");
     assert.ok(positions.every(y=>Math.abs(y-positions[0])<2),"Three choices must be horizontal");
    }
    process.stdout.write("PASS learning CSS "+path+" "+width+"px\\n");
   }
  }finally{await context.close();}
 }
}

async function waitForPreview(child){
 for(let n=0;n<120;n++){
  if(child.exitCode!==null)throw Error("Vite preview exited before startup: "+child.exitCode);
  try{
   const response=await fetch(origin+"/",{signal:AbortSignal.timeout(1000)});
   if(response.ok)return;
  }catch{/* Wait for Vite to bind its port. */}
  await sleep(200);
 }
 throw Error("Timed out waiting for Cloudflare preview");
}

function checkConsole(page,errors){
 page.on("pageerror",error=>errors.push("Uncaught: "+error.message));
 page.on("console",message=>{
  if(message.type()==="error"&&/hydration|hydrating|server rendered|content does not match|error occurred during hydration|Minified React error #(?:418|423|425)/i.test(message.text())){
   errors.push("Hydration: "+message.text());
  }
 });
}

async function verifyTeacherPhotoDirectDrag(browser){
 for(const [width,height] of [[360,640],[390,844],[430,932]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,locale:"zh-TW",reducedMotion:"reduce"});
  try{
   await context.addInitScript(()=>{
    localStorage.setItem("crew_onboarding_web_v1","completed");
    localStorage.setItem("crew_learn_language_confirmed_v1","1");
    localStorage.setItem("crew_gemini_api_key","mock-key-for-browser-smoke");
    window.__photoSpeechActions=0;
    window.CrewAI={};window.CrewLiveUI={};
    window.CrewLive={Session:class {
     constructor(options){this.options=options;this.running=false;this.ready=false;this.micMuted=false;window.__photoSession=this}
     async start(){this.running=true;this.ready=true;this.options.onState?.("ready");return this}
     setVolume(v){return v}
     getDurationMs(){return 1000}
     hasPendingPlayback(){return false}
     beginReading(){window.__photoSpeechActions++;return true}
     finishReading(){window.__photoSpeechActions++;return true}
     interrupt(){window.__photoSpeechActions++;return true}
     toggleMic(){window.__photoSpeechActions++;this.micMuted=!this.micMuted;return this.micMuted}
     sendControl(){return true}
     sendText(){return true}
     async stop(){this.running=false;this.ready=false}
    }};
   });
   // Never call real Gemini, usage, quota, or payment services.
   await context.route("**/*",route=>{
    const u=new URL(route.request().url());
    if(u.origin===origin&&u.pathname==="/api/auth/session")return route.fulfill({status:200,json:{enabled:true,providers:{google:false,github:false},user:null}});
    if(u.origin!==origin||u.pathname.startsWith("/api/"))return route.fulfill({status:503,contentType:"application/json",body:"{}"});
    return route.continue();
   });
   const page=await context.newPage(),cdp=await context.newCDPSession(page);
   await page.goto(origin+"/teacher/live",{waitUntil:"domcontentloaded"});
   const trigger=page.locator(".teacher-header-portrait"),photo=page.locator(".teacher-movable-photo"),image=photo.locator("img");
   await trigger.waitFor({state:"visible",timeout:20000});
   assert.equal(await photo.count(),0,"portrait initially closed");
   await page.locator(".live-controls .live-btn").click();
   await page.waitForFunction(()=>window.__photoSession?.ready&&document.querySelector(".teacher-call-header .friend-call-end"));
   await page.evaluate(()=>{
    const session=window.__photoSession,turns=[];
    for(let i=0;i<10;i++){
     const turn={id:"photo-turn-"+i,output:("This is a mock teacher reply for transcript scrolling. ").repeat(6)};
     turns.push(turn);session.options.onTranscriptTurn?.(turn,turns.slice());
    }
   });
   const captions=page.locator(".friend-chat-bubbles");
   await captions.waitFor({state:"visible"});
   await page.waitForFunction(()=>{const e=document.querySelector(".friend-chat-bubbles");return e&&e.scrollHeight>e.clientHeight+20});
   await trigger.tap();await image.waitFor({state:"visible"});
   assert.equal(await photo.locator(".teacher-photo-move").count(),0);
   const rect=await image.boundingBox(),header=await page.locator(".teacher-call-header").boundingBox();
   assert.ok(rect.x<24&&rect.y>=header.y+header.height,"opens inside top-left below header");
   // Hit test the actual photo center, not the shell or the former corner button.
   const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
   assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.matches(".teacher-movable-photo>img"),{x,y}),true);
   const beforeScroll=await captions.evaluate(e=>e.scrollTop);
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
   for(let i=1;i<=5;i++)await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+i*12,y:y+i*12}]});
   await page.waitForFunction(({x,y})=>{const r=document.querySelector(".teacher-movable-photo>img").getBoundingClientRect();return r.x>x+30&&r.y>y+30},{x:rect.x,y:rect.y});
   const moved=await image.boundingBox();
   assert.ok(moved.x>rect.x+30&&moved.y>rect.y+30,"photo follows finger before touchend");
   await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
   assert.equal(await captions.evaluate(e=>e.scrollTop),beforeScroll,"photo drag cannot scroll captions");
   assert.equal(await page.evaluate(()=>window.__photoSpeechActions),0);
   // Mouse drag on the image's current center; clamp at the viewport/control boundary.
   await page.mouse.move(moved.x+moved.width/2,moved.y+moved.height/2);await page.mouse.down();
   await page.mouse.move(width-2,height-2,{steps:8});await page.mouse.up();
   const final=await photo.boundingBox(),dock=await page.locator(".teacher-call-voice-dock").boundingBox();
   assert.ok(final.x>moved.x&&final.y>moved.y,"mouse drags the actual image");
   assert.equal(await page.evaluate(()=>window.__photoSpeechActions),0,"neither drag activates speech controls");
   assert.ok(final.x>=0&&final.y>=header.y+header.height&&final.x+final.width<=width&&final.y+final.height<=dock.y+1,"clamp protects header and dock");
   await photo.focus();await page.keyboard.press("ArrowLeft");
   assert.ok((await photo.boundingBox()).x<final.x,"keyboard move");
   await photo.locator(".teacher-photo-dismiss").tap();await photo.waitFor({state:"detached"});
   // Verify real caption scrolling using touch after closing the photo.
   await page.waitForFunction(()=>document.querySelector(".friend-chat-bubbles").scrollTop>20);
   const c=await captions.boundingBox(),start=await captions.evaluate(e=>e.scrollTop);
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:c.x+c.width/2,y:c.y+Math.min(50,c.height/3)}]});
   for(let i=1;i<=5;i++)await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:c.x+c.width/2,y:c.y+Math.min(50,c.height/3)+i*Math.min(20,c.height/12)}]});
   await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
   await page.waitForFunction(start=>document.querySelector(".friend-chat-bubbles").scrollTop<start,start);
   await trigger.tap();await image.waitFor({state:"visible"});
   assert.ok((await image.boundingBox()).x<24,"reopen resets left");
   await trigger.tap();await photo.waitFor({state:"detached"});
   await page.reload({waitUntil:"domcontentloaded"});await trigger.waitFor({state:"visible"});
   assert.equal(await photo.count(),0,"new route mount starts closed");
   process.stdout.write("PASS teacher/live direct photo touch/mouse drag, clamp, close and transcript scroll "+width+"x"+height+"\n");
  }finally{await context.close()}
 }
}

async function run(){
 const vite=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--config","vite.web.config.ts","--host","127.0.0.1","--port","4179","--strictPort"],{
  cwd:process.cwd(),
  env:{...process.env,CREW_DEPLOY_TARGET:"cloudflare"},
  stdio:["ignore","pipe","pipe"]
 });
 let viteErrors="";
 vite.stderr.on("data",chunk=>{viteErrors+=chunk.toString()});
 let browser;
 try{
  await waitForPreview(vite);
  browser=await chromium.launch({
   channel:process.env.CREW_CHROME_CHANNEL||"chrome",
   headless:true,
   args:["--no-sandbox"]
  });
  await verifyTeacherPhotoDirectDrag(browser);
  // Android WebView's ordinary tabs must remain in one document, including
  // returning to the previously loaded home. Native shell treats HTTP errors
  // on main-frame navigation as a full-screen failure.
  const apkContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
   userAgent:"Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36 CrewAndroidShell/1"});
  await apkContext.addInitScript(()=>{
   localStorage.setItem("crew_onboarding_web_v1","existing");
   localStorage.setItem("crew_learn_language_confirmed_v1","1");
  });
  try{
   const apkPage=await apkContext.newPage();
   const documentRequests=[];
   apkPage.on("request",request=>{if(request.isNavigationRequest()&&request.frame()===apkPage.mainFrame())documentRequests.push(request.url());});
   await apkPage.goto(origin+"/",{waitUntil:"networkidle"});
   await apkPage.locator(".voice-portal").waitFor({state:"visible",timeout:15000});
   await apkPage.waitForFunction(()=>performance.getEntriesByName("koolo:primary:mounted:home").length>0);
   // A document reload on return would hit the reported 503; SPA navigation must not.
   await apkPage.route(url=>url.origin===origin&&url.pathname==="/",route=>{
    if(route.request().isNavigationRequest()&&route.request().frame()===apkPage.mainFrame())return route.fulfill({status:503,contentType:"text/plain",body:"Transient test failure"});
    return route.continue();
   });
   for(let cycle=0;cycle<3;cycle++){
    await apkPage.locator('.crew-mobile-dock-item[href="/learn"]').click();
    await apkPage.waitForURL(url=>url.pathname==="/learn");
    await apkPage.locator(".crew-section-learn").waitFor({state:"visible",timeout:15000});
    await apkPage.locator('.crew-mobile-dock-item[href="/"]').click();
    await apkPage.waitForURL(url=>url.pathname==="/");
    await apkPage.locator(".voice-portal").waitFor({state:"visible",timeout:15000});
   }
   assert.deepEqual(documentRequests,[origin+"/"],"APK Home/Learn tab switches must never reload HTML");
   process.stdout.write("PASS APK Home/Learn round-trip stays in one document\n");
  }finally{await apkContext.close();}
  // Exact public Home snapshots must paint while the browser entry is still blocked.
  // This is a deterministic correctness check, not a machine-dependent latency budget.
  for(const route of ["/","/en/","/ja/"]){
   const startupContext=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block"});
   let release;
   const gate=new Promise(resolve=>{release=resolve});
   try{
    const page=await startupContext.newPage();
    const errors=[];checkConsole(page,errors);
    await page.route(/\/assets\/build\/[^/?]+\.js(?:\?|$)/,async request=>{await gate;await request.continue()});
    await page.goto(origin+route,{waitUntil:"commit",timeout:30000});
    await page.locator("header.app-header").waitFor({state:"visible",timeout:15000});
    await page.locator("main").waitFor({state:"visible",timeout:15000});
    assert.equal(await page.locator("#root").getAttribute("data-crew-ssg-path"),route.replace(/\/$/,"")||"/");
    assert.equal(await page.locator(".koolo-boot-loader").count(),1);
    assert.equal(await page.locator(".koolo-boot-loader").isVisible(),false,"Matching SSG must not show the boot logo: "+route);
    assert.equal(await page.evaluate(()=>performance.getEntriesByName("koolo:startup:entry-ready").length),0,"Entry must still be blocked");
    release();
    await page.waitForFunction(()=>performance.getEntriesByName("koolo:primary:mounted:home").length>0,null,{timeout:20000});
    const marks=await page.evaluate(()=>Object.fromEntries(performance.getEntriesByType("mark").filter(mark=>mark.name.startsWith("koolo:startup:")||mark.name==="koolo:primary:mounted:home").map(mark=>[mark.name,Math.round(mark.startTime)])));
    for(const phase of ["entry-ready","ssg-present","home-module-start","locale-ready","hydrate-requested","home-module-ready"]){
     assert.ok(Number.isFinite(marks["koolo:startup:"+phase]),"Missing startup mark: "+phase+" "+route);
    }
    assert.ok(marks["koolo:startup:home-module-start"]<=marks["koolo:startup:locale-ready"],"Home preload must start before locale settles");
    assert.equal(await page.locator(".koolo-boot-loader").isVisible(),false);
    assert.deepEqual(errors,[],"Startup hydration errors: "+route);
    process.stdout.write("HOME_STARTUP "+route+" "+JSON.stringify(marks)+"\n");
   }finally{release();await startupContext.close()}
  }
  // Fresh visitors on both phone and desktop must reach Home without any modal.
  for(const [width,height] of [[390,844],[1280,800]]){
   const onboardingContext=await browser.newContext({viewport:{width,height},locale:"zh-TW"});
   try{
    const first=await onboardingContext.newPage();
    await first.goto(origin+"/",{waitUntil:"domcontentloaded"});
    await first.locator("main h1").waitFor({state:"visible",timeout:15000});
    await first.getByText("今日小語",{exact:true}).first().waitFor({state:"visible",timeout:15000});
    await first.waitForTimeout(300); // Allow the lazy gate to hydrate before asserting it stays closed.
    assert.equal(await first.locator(".crew-onboarding-dialog[open]").count(),0,"Fresh Home must not open a guide at "+width);
    assert.equal(await first.evaluate(()=>localStorage.getItem("crew_onboarding_web_v1")),null,"Home visit is not a completed guide");
    // The primary path must be clickable without dismissing an overlay.
    if(width>=768){
     await first.locator(".crew-home-world .crew-home-portal").waitFor({state:"visible",timeout:15000});
     await first.locator(".crew-portal-cta").click({timeout:10000});
    }else{
     await first.getByText("文字聊天",{exact:true}).first().click({timeout:10000});
    }
    await first.waitForURL(url=>url.pathname==="/friend/live"&&url.searchParams.get("chat")==="text",{timeout:15000});
    await first.goto(origin+"/settings",{waitUntil:"domcontentloaded"});
    await first.locator(".crew-settings-onboarding-replay").click();
    await first.locator(".crew-onboarding-dialog[open]").waitFor({state:"visible",timeout:15000});
    assert.match(await first.locator("#crew-onboarding-title").textContent()||"",/歡迎來到 Crew/);
    assert.equal(await first.locator(".crew-onboarding-dialog").getByText("免註冊免費體驗 AI 語音 5 分鐘",{exact:false}).count(),0);
    if(width>=768){
     // A voluntarily replayed guide still completes its language preference flow.
     await first.locator(".crew-onboarding-footer .crew-onboarding-primary").click();
     assert.equal(await first.locator(".crew-onboarding-tile").count(),4);
     await first.locator(".crew-onboarding-tile").filter({hasText:"練習外語"}).click();
     await first.locator(".crew-onboarding-footer .crew-onboarding-primary").click();
     await first.locator(".crew-onboarding-setting select").selectOption("日文");
     await first.locator(".crew-onboarding-footer .crew-onboarding-primary").click();
     await first.waitForURL(url=>url.pathname==="/teacher/live"&&url.searchParams.get("lesson")==="daily_u1_l1");
     assert.equal(await first.evaluate(()=>localStorage.getItem("crew_onboarding_web_v1")),"completed");
     assert.equal(await first.evaluate(()=>localStorage.getItem("crew_teacher_lang")),"日文");
     await first.goto(origin+"/settings",{waitUntil:"domcontentloaded"});
     await first.locator(".crew-settings-onboarding-replay").click();
     await first.locator(".crew-onboarding-dialog[open]").waitFor({state:"visible"});
    }
    await first.locator(".crew-onboarding-skip").click();
    assert.equal(await first.evaluate(()=>localStorage.getItem("crew_onboarding_web_v1")),"skipped");
    await first.goto(origin+"/",{waitUntil:"domcontentloaded"});
    await first.locator("main h1").waitFor({state:"visible",timeout:15000});
    assert.equal(await first.locator(".crew-onboarding-dialog[open]").count(),0);
    process.stdout.write("PASS nonblocking Home, text chat and optional Settings guide "+width+"px\n");
   }finally{await onboardingContext.close();}
  }
  await verifyLearningResponsiveLayout(browser);
  await verifyFortuneReader(browser,origin);
   const context=await browser.newContext({viewport:{width:1280,height:800}});
  await context.addInitScript(()=>localStorage.setItem("crew_onboarding_web_v1","existing"));
  for(const route of routes){
   const errors=[];
   const page=await context.newPage();
   checkConsole(page,errors);
   const response=await page.goto(origin+route,{waitUntil:"domcontentloaded",timeout:30000});
   assert.equal(response?.status(),200,"route should return 200: "+route);
   await page.locator("header.app-header").waitFor({state:"visible",timeout:15000});
   await page.locator("nav.global-nav").waitFor({state:"visible",timeout:15000});
   assert.ok(await page.locator("main h1").count(),"Missing SSG heading: "+route);
   assert.equal(await page.locator(".crew-build-section").count(),0,"Version info must not appear outside settings: "+route);
   const computed=await page.locator("header.app-header").evaluate(el=>{
    const css=getComputedStyle(el);
    return {height:el.getBoundingClientRect().height,display:css.display};
   });
   assert.ok(computed.height>20&&computed.display!=="none","Crew CSS missing: "+route);
   const bodyStart=await page.locator("body").evaluate(el=>el.textContent?.trim().slice(0,5)||"");
   assert.ok(!bodyStart.startsWith("\\n"),"literal escaped newline visible: "+route);
   await page.waitForTimeout(300);
   assert.deepEqual(errors,[],"Browser hydration error on "+route);
   await page.close();
    process.stdout.write("PASS prerender + hydrate "+route+"\n");
  }
  // Crew World: integrated React desktop/mobile visual geometry, bilingual copy and interactions.
  for(const setup of [
    {route:"/",width:360,height:780,mobile:true},
    {route:"/",width:390,height:844,mobile:true},
    {route:"/",width:1440,height:900,mobile:false},
    {route:"/en/",width:393,height:852,mobile:true},
    {route:"/en/",width:1280,height:800,mobile:false}
  ]){
    const view=await browser.newContext({viewport:{width:setup.width,height:setup.height},isMobile:setup.mobile,hasTouch:setup.mobile,deviceScaleFactor:1});
    await view.addInitScript(()=>localStorage.setItem("crew_onboarding_web_v1","existing"));
    const page=await view.newPage();
    const errors=[];checkConsole(page,errors);
    try{
      await page.goto(origin+setup.route,{waitUntil:"domcontentloaded",timeout:30000});
      await page.locator(".crew-home-world .crew-home-portal").waitFor({state:"visible",timeout:15000});
      assert.equal(await page.locator(".crew-portal-cta").count(),1,"Only one primary CTA");
      assert.equal(await page.locator('.crew-portal-tabs [role="tab"]').count(),4,"Four manual portal tabs");
      assert.equal(await page.locator(".crew-portal-motion, .crew-portal-hint").count(),0,"No pause control or motion hint");
      assert.ok(await page.locator(".crew-portal-content h1").isVisible(),"Visible chat heading");
      const initial=await page.locator(".crew-portal-content h1").textContent();
      assert.ok(initial?.trim(),"Non-empty translated chat heading");
      if(setup.mobile){
        await page.waitForFunction(() =>
          document.querySelector(".crew-portal-field")?.getAttribute("data-ready")==="true",
          null,{timeout:12000}
        );
        const portalState=await page.evaluate(()=>{
          const field=document.querySelector(".crew-portal-field");
          const canvas=field?.querySelector("canvas");
          return {ready:field?.getAttribute("data-ready"),width:canvas?.width||0,height:canvas?.height||0};
        });
        assert.equal(portalState.ready,"true","Mobile KV initializes the real Canvas");
        assert.ok(portalState.width>0&&portalState.height>0,"Mobile particle surface is sized");
      }
      await restorePortalFirstScreen(page);
      const metric=await page.evaluate(()=>{
        const rect=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {x:r.left,right:r.right,y:r.top,bottom:r.bottom,width:r.width,height:r.height}};
        return {screenWidth:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,
          heading:rect(".crew-portal-content h1"),cta:rect(".crew-portal-cta"),tabs:rect(".crew-portal-tabs"),
          tabsButtons:[...document.querySelectorAll('.crew-portal-tabs [role="tab"]')].map(el=>{const r=el.getBoundingClientRect();return {y:r.top,bottom:r.bottom,height:r.height,width:r.width}}),
          nav:rect(".global-nav"),bridge:rect(".crew-home-world-bridge"),shorts:rect(".crew-home-shorts")};
      });
      assert.ok(metric.scrollWidth<=metric.screenWidth+2,"No horizontal overflow: "+JSON.stringify({setup,metric}));
      assert.ok(metric.heading.bottom<=metric.cta.y,"Headline precedes CTA");
      assert.ok(metric.cta.bottom<=metric.tabs.y,"CTA and tabs do not overlap: "+JSON.stringify({setup,metric}));
      assert.equal(metric.tabsButtons.length,4,"Four tab buttons");
      assert.ok(metric.cta.height>=44,"CTA remains a touch target");
      for(const tab of metric.tabsButtons){
        assert.ok(tab.height>=44&&tab.width>=44,"Tabs retain >=44px touch targets");
        if(setup.mobile)assert.ok(tab.bottom<=metric.nav.y,"All tabs fit above the bottom navigation: "+JSON.stringify({setup,metric}));
      }
      if(setup.mobile)assert.ok(metric.shorts.y>=metric.nav.y,"Shorts start below the first viewport");
      assert.ok(metric.bridge.y<metric.shorts.y,"Photos follow the KV");
      await assertPortalStageLayout(page,setup.width,setup.height,setup.route+" initial portal");
      const href=await page.locator(".crew-portal-cta").getAttribute("href");
      assert.match(href||"",/\/(?:friend\/live\?id=zoe|account#settings-gemini)$/, "CTA targets direct chat or exhausted setup");
      const homeUrl=page.url();
      const headings=new Set();
      const sample=()=>page.locator(".crew-home-portal canvas").evaluate(canvas=>{
        const pixels=canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;
        let hash=2166136261;for(const value of pixels)hash=Math.imul(hash^value,16777619)>>>0;
        return hash;
      });
      assert.equal(await page.locator(".crew-home-portal canvas").count(),1,"Exactly one canvas covers the hero");
      const canvasStates=new Set();
      for(const [mode,target] of [["chat","/friend/live?id=zoe"],["learn","/teacher"],["fortune","/fortune"],["play","/games/1a2b"]]){
        const tab=page.locator('.crew-portal-tab[data-mode="'+mode+'"]');
        await tab.click();
        await restorePortalFirstScreen(page);
        assert.equal(page.url(),homeUrl,"Selecting a tab does not navigate");
        assert.equal(await tab.getAttribute("aria-selected"),"true");
        assert.equal(await tab.getAttribute("tabindex"),"0");
        assert.equal(await page.locator('.crew-portal-tabs [role="tab"][tabindex="0"]').count(),1,"Only selected tab enters the tab order");
        assert.ok((await tab.textContent())?.trim(),"Every tab has a text name");
        const panelId=await tab.getAttribute("aria-controls");
        assert.ok(panelId,"Tab controls a named panel");
        assert.equal(await page.locator('[role="tabpanel"]').getAttribute("id"),panelId);
        assert.equal(await page.locator('[role="tabpanel"]').getAttribute("aria-labelledby"),await tab.getAttribute("id"));
        const url=new URL(await page.locator(".crew-portal-cta").getAttribute("href"),origin);
        assert.equal(url.pathname.replace(/^\/en(?=\/)/,"" ).replace(/\/$/,"" )+url.search,target,"Active CTA targets "+mode);
        const heading=await page.locator(".crew-portal-content h1").textContent();headings.add(heading);
        await page.waitForTimeout(150);
        assert.equal(await page.locator(".crew-portal-content h1").textContent(),heading,"Heading stays stable between selections");
        if(setup.width===390&&setup.route==="/"){await page.waitForTimeout(700);canvasStates.add(await sample());}
      }
      assert.equal(headings.size,4,"Each tab has distinct translated copy");
      if(setup.width===390&&setup.route==="/"){
        assert.equal(canvasStates.size,4,"The single particle surface changes for all four selected modes");
        const manualHeading=await page.locator(".crew-portal-content h1").textContent();
        await page.waitForTimeout(5300);
        assert.equal(await page.locator(".crew-portal-content h1").textContent(),manualHeading,"Heading never auto-rotates after the old 5-second interval");
      }
      await page.locator('.crew-portal-tab[data-mode="chat"]').hover();
      assert.equal(await page.locator('.crew-portal-tab[data-mode="play"]').getAttribute("aria-selected"),"true","Hover does not select a tab");
      await page.locator('.crew-portal-tab[data-mode="play"]').press("Home");
      assert.equal(await page.locator('.crew-portal-tab[data-mode="chat"]').getAttribute("aria-selected"),"true");
      await page.locator('.crew-portal-tab[data-mode="chat"]').press("ArrowLeft");
      assert.equal(await page.locator('.crew-portal-tab[data-mode="play"]').getAttribute("aria-selected"),"true","ArrowLeft wraps");
      await page.locator('.crew-portal-tab[data-mode="play"]').press("ArrowRight");
      assert.equal(await page.locator('.crew-portal-tab[data-mode="chat"]').getAttribute("aria-selected"),"true","ArrowRight wraps");
      await page.locator('.crew-portal-tab[data-mode="chat"]').press("End");
      assert.equal(await page.locator('.crew-portal-tab[data-mode="play"]').getAttribute("aria-selected"),"true");
      const screenshots=page.locator(".crew-home-shorts .crew-home-short-card");
      await screenshots.first().waitFor({state:"visible",timeout:18000});
      assert.ok(await screenshots.count()>=2,"Live Shorts feed should show multiple image stories");
      const cards=await page.locator(".crew-home-shorts-grid").evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth}));
      assert.ok(cards.scroll>cards.client,"Shorts must be horizontally scrollable");
      const photo=page.locator(".crew-home-short-card .crew-home-short-photo").first();
      assert.match(await photo.getAttribute("href")||"",/^(?:\/en)?\/teacher\/shorts\?post=/);
      const chat=page.locator(".crew-home-short-card .crew-home-short-question").first();
      assert.ok((await chat.getAttribute("href")||"").startsWith("/"),"Shorts keeps friend chat");
      assert.equal(await page.locator(".crew-portal-motion").count(),0,"No decorative pause control");
      assert.deepEqual(errors,[],"No runtime / hydration errors");
      process.stdout.write("PASS Crew World responsive portal + Shorts "+setup.route+" "+setup.width+"px\n");
    }finally{await view.close();}
  }

  // Motion-constrained devices redraw a complete selected frame without scheduling RAF.
  for(const policy of ["reduced-motion","save-data"]){
    const staticContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:policy==="reduced-motion"?"reduce":"no-preference"});
    await staticContext.addInitScript(policy=>{
      localStorage.setItem("crew_onboarding_web_v1","existing");
      if(policy==="save-data")Object.defineProperty(navigator,"connection",{value:{saveData:true},configurable:true});
      window.__portalRafCalls=0;
      const original=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=callback=>{window.__portalRafCalls++;return original(callback)};
    },policy);
    const staticPage=await staticContext.newPage();
    try{
      await staticPage.goto(origin+"/",{waitUntil:"domcontentloaded",timeout:30000});
      await staticPage.waitForFunction(()=>document.querySelector(".crew-portal-field")?.getAttribute("data-ready")==="true",null,{timeout:12000});
      const canvas=staticPage.locator(".crew-home-portal canvas");
      assert.equal(await canvas.count(),1,"One static canvas for "+policy);
      const pictures=new Set();
      for(const mode of ["chat","learn","fortune","play"]){
        await staticPage.locator('.crew-portal-tab[data-mode="'+mode+'"]').click();
        await staticPage.waitForTimeout(80);
        const before=await canvas.evaluate(el=>el.toDataURL());pictures.add(before);
        const rafBefore=await staticPage.evaluate(()=>window.__portalRafCalls);
        await staticPage.waitForTimeout(180);
        assert.equal(await canvas.evaluate(el=>el.toDataURL()),before,policy+" never animates "+mode+" pixels");
        assert.equal(await staticPage.evaluate(()=>window.__portalRafCalls),rafBefore,policy+" schedules no animation frames while idle");
        await assertPortalCtaPixels(staticPage,policy+" "+mode);
      }
      assert.equal(pictures.size,4,policy+" redraws a distinct complete static frame for every selected tab");
    }finally{await staticContext.close();}
  }

  // Every tab label and CTA must fit above the fixed nav at all acceptance sizes.
  for(const locale of ["zh-TW","en","de","es","fr","id","ja","ko","pt-BR","th","vi"]){
    const view=await browser.newContext({viewport:{width:320,height:640},isMobile:true,hasTouch:true,reducedMotion:"reduce",
      userAgent:"Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36"});
    await view.addInitScript(()=>localStorage.setItem("crew_onboarding_web_v1","existing"));
    const page=await view.newPage(),errors=[];checkConsole(page,errors);
    try{
      await page.goto(origin+(locale==="zh-TW"?"/":"/"+locale+"/"),{waitUntil:"domcontentloaded",timeout:30000});
      await page.locator('.crew-portal-tabs [role="tab"]').first().waitFor({state:"visible",timeout:15000});
      for(const [width,height] of [[320,640],[390,844],[412,915],[844,390],[932,430],[740,360],[667,375],[1100,800],[1180,820],[1280,720],[1366,768],[1440,900],[1536,864],[1920,1080]]){
        await page.setViewportSize({width,height});
        await restorePortalFirstScreen(page);
        for(const mode of ["chat","learn","fortune","play"]){
          await page.locator('.crew-portal-tab[data-mode="'+mode+'"]').click();
          await restorePortalFirstScreen(page);
          const metric=await page.evaluate(()=>{
            const nav=document.querySelector(".global-nav").getBoundingClientRect();
            const cta=document.querySelector(".crew-portal-cta").getBoundingClientRect();
            const hero=document.querySelector(".crew-home-portal");
            const tabs=[...document.querySelectorAll('.crew-portal-tabs [role="tab"]')].map(el=>{
              const r=el.getBoundingClientRect(),style=getComputedStyle(el);
              return {top:r.top,bottom:r.bottom,width:r.width,height:r.height,overflow:el.scrollWidth>el.clientWidth+1,
                ellipsis:style.textOverflow==="ellipsis",wordBreak:style.wordBreak,wrap:style.overflowWrap};
            });
            return {scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth,navY:nav.top,
              documentLang:document.documentElement.lang,heroLang:hero.lang,
              ringEnvelope:Number.parseFloat(getComputedStyle(hero).getPropertyValue("--portal-copy-ring-envelope")),headingRight:hero.querySelector("h1").getBoundingClientRect().right,
              cta:{top:cta.top,bottom:cta.bottom,height:cta.height},tabs};
          });
          const label=locale+" "+width+"x"+height+" "+mode+": "+JSON.stringify(metric);
          assert.equal(metric.documentLang,locale,"Document language matches the requested locale "+label);
          assert.equal(metric.heroLang,locale,"Hero language matches the requested locale "+label);
          if(locale==="id"&&width===1280&&height===720&&mode==="learn"){
            assert.equal(metric.documentLang,"id","Indonesian learn route keeps document lang=id "+label);
            assert.equal(metric.heroLang,"id","Indonesian learn hero keeps lang=id "+label);
            assert.equal(metric.ringEnvelope,1.35,"Indonesian learn override actually applies at 1280x720 "+label);
            assert.ok(metric.headingRight<=500,"Indonesian learn heading stays within the fixed 500px acceptance bound "+label);
          }
          assert.ok(metric.scroll<=metric.viewport+2,"No horizontal overflow "+label);
          assert.ok(metric.cta.height>=44&&metric.cta.top>=58,"CTA remains visible and touchable "+label);
          assert.equal(metric.tabs.length,4);
          assert.ok(Math.max(...metric.tabs.map(tab=>tab.height))-Math.min(...metric.tabs.map(tab=>tab.height))<=1,"Equal tab heights "+label);
          for(const tab of metric.tabs){
            assert.ok(tab.height>=44&&tab.width>=44,"Tab targets >=44px "+label);
            assert.ok(!tab.overflow&&!tab.ellipsis&&tab.wordBreak!=="break-all"&&tab.wrap!=="anywhere","Labels fit without truncation or mid-word breaks "+label);
            if(width<1100)assert.ok(tab.top>=58&&tab.bottom<=metric.navY&&metric.cta.bottom<=metric.navY,"CTA and tabs above bottom nav "+label);
          }
          await assertPortalStageLayout(page,width,height,label);
        }
      }
      assert.deepEqual(errors,[],locale+" portal runtime errors");
    }finally{await view.close();}
  }

  // Validate every on-demand Beta locale in a real browser. Keep this inside
  // the existing Cloudflare smoke workflow to avoid extra Actions minutes.
  for(const locale of ["ja","es","pt-BR","id","ko","fr","de","vi","th"]){
    const homeStrings=JSON.parse(readFileSync(new URL("../web-spa/src/i18n/locales/"+locale+"/home.json",import.meta.url),"utf8"));
    const settingsStrings=JSON.parse(readFileSync(new URL("../web-spa/src/i18n/locales/"+locale+"/settings.json",import.meta.url),"utf8"));
    const teacherStrings=JSON.parse(readFileSync(new URL("../web-spa/src/i18n/locales/"+locale+"/teacher.json",import.meta.url),"utf8"));
    const view=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await view.addInitScript(()=>{
      localStorage.setItem("crew_teacher_lang","日文");
      localStorage.setItem("crew_teacher_native_lang","繁體中文");
      localStorage.setItem("crew_teacher_chatMode","practice");
      localStorage.setItem("crew_teacher_speakingPace","slow");
    });
    const page=await view.newPage(),errors=[];
    checkConsole(page,errors);
    try{
      const route="/"+locale+"/games/";
      const response=await page.goto(origin+route,{waitUntil:"domcontentloaded",timeout:30000});
      assert.equal(response?.status(),200,locale+" direct game deep link");
      await page.locator(".crew-play-hero h1").waitFor({state:"visible",timeout:15000});
      assert.equal((await page.locator(".crew-play-hero h1").textContent())?.trim(),homeStrings.playHub.heading,locale+" translated game title");
      assert.equal(await page.locator("html").getAttribute("lang"),locale,locale+" document locale");
      const geometry=await page.evaluate(()=>({
        scroll:document.documentElement.scrollWidth,
        client:document.documentElement.clientWidth,
        learn:localStorage.getItem("crew_teacher_lang"),
        native:localStorage.getItem("crew_teacher_native_lang"),
        chat:localStorage.getItem("crew_teacher_chatMode"),
        pace:localStorage.getItem("crew_teacher_speakingPace")
      }));
      assert.ok(geometry.scroll<=geometry.client+2,locale+" mobile overflow: "+JSON.stringify(geometry));
      assert.deepEqual([geometry.learn,geometry.native,geometry.chat,geometry.pace],["日文","繁體中文","practice","slow"],locale+" UI language does not change learning preferences");
      await page.reload({waitUntil:"domcontentloaded",timeout:30000});
      await page.locator(".crew-play-hero h1").waitFor({state:"visible",timeout:15000});
      assert.equal((await page.locator(".crew-play-hero h1").textContent())?.trim(),homeStrings.playHub.heading,locale+" direct refresh retains translation");
      await page.goto(origin+"/"+locale+"/settings/",{waitUntil:"domcontentloaded",timeout:30000});
      await page.locator("#settings-device h2").waitFor({state:"visible",timeout:15000});
      assert.equal((await page.locator("#settings-device h2").textContent())?.trim(),settingsStrings.device.heading,locale+" Settings translation");
      await page.locator(".crew-language-trigger").first().click();
      assert.equal(await page.locator(".crew-language-dialog[open] .crew-language-option").count(),11,locale+" no preview languages in picker");
      await page.locator(".crew-language-dialog[open] .crew-language-close").click();
      assert.equal(await page.evaluate(()=>localStorage.getItem("crew_teacher_lang")),"日文",locale+" Settings retains target language");
      // Walk the remaining user-facing destinations with the same saved
      // learning-language settings. No screenshots/artifacts are uploaded.
      for(const destination of ["/","/chat/","/explore/","/learn/","/me/","/teacher/","/teacher/roles?mode=friends","/story/","/fortune/","/timeline/","/teacher/shorts/"]){
        const url="/"+locale+destination;
        const response=await page.goto(origin+url,{waitUntil:"domcontentloaded",timeout:30000});
        assert.equal(response?.status(),200,locale+" opens "+destination);
        await page.locator("main").first().waitFor({state:"visible",timeout:15000});
        const snapshot=await page.evaluate(()=>({
          lang:document.documentElement.lang,
          viewport:document.documentElement.clientWidth,
          document:document.documentElement.scrollWidth,
          target:localStorage.getItem("crew_teacher_lang"),
          native:localStorage.getItem("crew_teacher_native_lang"),
          pace:localStorage.getItem("crew_teacher_speakingPace"),
          mode:localStorage.getItem("crew_teacher_chatMode")
        }));
        assert.equal(snapshot.lang,locale,locale+" remains selected on "+destination);
        if(destination==="/explore/"){
          const heading=page.locator(".crew-section-explore h1");
          await heading.waitFor({state:"visible",timeout:15000});
          assert.equal((await heading.textContent())?.trim(),homeStrings.sectionExplore.title,locale+" Explore localized heading");
          const tiles=page.locator(".crew-explore-grid .crew-explore-tile");
          assert.equal(await tiles.count(),1,locale+" legacy Explore retains only Fortune");
          assert.equal(await page.locator('.crew-explore-grid a[href="/circle"]').count(),0,locale+" Circle is hidden from Explore");
          for(const [position,kind] of ["fortune"].entries()){
            assert.equal((await tiles.nth(position).locator("strong").textContent())?.trim(),homeStrings.sectionExplore[kind].title,locale+" Explore translated "+kind);
          }
        }
        if(["/chat/","/learn/","/me/"].includes(destination)){
          const section=destination.slice(1,-1);
          const strings=homeStrings.sectionHubs[section];
          const root=page.locator(".crew-section-"+section);
          await root.locator(".crew-section-heading h1").waitFor({state:"visible",timeout:15000});
          assert.equal((await root.locator(".crew-section-heading h1").textContent())?.trim(),strings.title,locale+" "+section+" heading");
          assert.equal((await root.locator(".crew-section-heading p").textContent())?.trim(),strings.intro,locale+" "+section+" intro");
          if(section==="me"){
           assert.equal((await root.locator(".crew-section-hero-copy strong").textContent())?.trim(),strings.hero.title,locale+" me main card");
           assert.equal((await root.locator(".crew-section-eyebrow").textContent())?.trim(),strings.hero.tag,locale+" me label");
          }
          if(section==="learn"){
           assert.equal((await root.locator(".crew-section-focus-card h2").textContent())?.trim(),strings.firstTopic,locale+" new learner focus");
           assert.equal((await root.locator(".crew-section-focus-card .kicker").textContent())?.trim(),strings.newLabel,locale+" first-run label");
           assert.ok((await root.locator(".crew-section-focus-card .crew-action-primary").getAttribute("href")||"").includes("/learn"),locale+" teacher CTA");
          }
          const keys=section==="chat"?["games","memory"]:section==="learn"?["center","scenarios","textbook","pronunciation","reports"]:["readings","stories","memory","settings","reports"];
          const cards=root.locator(".crew-section-grid .crew-section-card");
          assert.equal(await cards.count(),keys.length+(section==="me"?1:0),locale+" "+section+" card count");
          for(const [position,key] of keys.entries()){
           const isVocab=section==="learn"&&key==="center";
           const expectedTitle=isVocab?teacherStrings.learn.vocab:strings.items[key].title;
           const expectedDesc=isVocab?teacherStrings.learn.vocabDesc:strings.items[key].desc;
           assert.equal((await cards.nth(position).locator("strong").textContent())?.trim(),expectedTitle,locale+" "+section+" "+key+" localized title");
           assert.equal((await cards.nth(position).locator("small").textContent())?.trim(),expectedDesc,locale+" "+section+" "+key+" localized description");
           if(isVocab)assert.ok((await cards.nth(position).getAttribute("href"))?.endsWith("/teacher/vocabulary"),locale+" direct vocabulary access");
          }
          if(section==="chat"){
           assert.equal((await root.locator(".crew-section-people h2").textContent())?.trim(),strings.meetFriends,locale+" translated friend heading");
           assert.equal(await root.locator(".crew-section-friend").count(),6,locale+" six real featured friends");
           assert.equal((await root.locator(".crew-section-friend").first().locator(".crew-section-friend-bio").textContent())?.trim(),strings.friendBios.zoe,locale+" localized biography");
           assert.equal(await root.locator(".crew-section-carousel-actions button").count(),2,locale+" manual controls");
          }
          if(section==="learn"){
           assert.equal((await root.locator(".crew-today-learning-heading").textContent())?.trim(),homeStrings.todayLearning.heading,locale+" daily progress heading");
           assert.ok((await root.locator(".crew-section-learning .crew-action-text").textContent()||"").includes(strings.threeMinuteTitle),locale+" secondary speaking action");
          }
          if(section==="me")assert.ok((await cards.last().getAttribute("href"))?.endsWith("/settings#settings-device"),locale+" device settings destination");
          if(section==="me")assert.equal((await root.locator(".crew-section-footnote").textContent())?.trim(),strings.footnote,locale+" local data warning");
          if(locale==="ja"){
           await page.reload({waitUntil:"domcontentloaded",timeout:30000});
           await page.locator(".crew-section-"+section+" .crew-section-heading h1").waitFor({state:"visible",timeout:15000});
           assert.equal((await page.locator(".crew-section-"+section+" .crew-section-heading h1").textContent())?.trim(),strings.title,"ja "+section+" refresh preserves Japanese");
          }
        }
        assert.ok(snapshot.document<=snapshot.viewport+2,locale+" overflow on "+destination+": "+JSON.stringify(snapshot));
        assert.deepEqual([snapshot.target,snapshot.native,snapshot.pace,snapshot.mode],["日文","繁體中文","slow","practice"],locale+" learning isolation on "+destination);
        process.stdout.write("PASS Beta route "+locale+" "+destination+"\n");
      }
      assert.deepEqual(errors,[],locale+" browser/console errors");
      process.stdout.write("PASS Beta i18n mobile deep link, refresh, settings and language isolation "+locale+"\n");
    }finally{await view.close();}
  }

  // Fortune homepage and saved readings must remain accessible even when
  // external astrology engines (or the optional AI core) cannot be fetched.
  const offlineFortuneContext=await browser.newContext({viewport:{width:390,height:844}});
  // A normal browser can contain old/invalid history records that do not
  // exist in incognito mode; keep those from crashing React after hydration.
  await offlineFortuneContext.addInitScript(()=>{
   localStorage.setItem("crew_fortune_readings_v2",JSON.stringify([
    null,{id:"saved-bazi",mode:"bazi",summary:"保留的命盤",createdAt:"2026-10-01T12:00:00.000Z"},
    {id:"legacy-invalid",mode:"other",summary:{unexpected:true}}
   ]));
  });
  const offlineFortune=await offlineFortuneContext.newPage(),unwantedRequests=[],fortuneErrors=[];
  checkConsole(offlineFortune,fortuneErrors);
  await offlineFortune.route("**/*",route=>{
   const url=route.request().url();
   if(/(?:cdn\.jsdelivr\.net\/npm\/(?:lunar-javascript|astronomy-engine)|\/features\/fortune\/|\/crew\.js(?:\?|$))/.test(url)){
    unwantedRequests.push(url);
    return route.abort();
   }
   return route.continue();
  });
  const fortuneResponse=await offlineFortune.goto(origin+"/fortune/",{waitUntil:"domcontentloaded"});
  assert.equal(fortuneResponse?.status(),200);
  await offlineFortune.locator(".fortune-home-mode").first().waitFor({state:"visible",timeout:15000});
  await offlineFortune.waitForTimeout(600);
  assert.equal(await offlineFortune.locator(".fortune-home-mode").count(),3,"Fortune modes remain visible offline");
  assert.equal(await offlineFortune.locator(".fortune-history-row").count(),0,"Free records must not appear in the report library");
  assert.equal(await offlineFortune.locator(".fortune-header-history").getAttribute("href"),"/fortune/purchases");
  assert.deepEqual(unwantedRequests,[],"Fortune homepage should not request external engines");
  assert.deepEqual(fortuneErrors,[],"Fortune homepage must not crash without external engines");
  await offlineFortuneContext.close();
  process.stdout.write("PASS Fortune homepage works without remote astrology scripts\n");

  // Retired Timeline URLs must remain usable without loading the retired UI or portraits.
  const timelineErrors=[],timelineRequests=[];
  const timeline=await context.newPage();
  checkConsole(timeline,timelineErrors);
  timeline.on("request",request=>{
   if(/\/assets\/timeline\/|Timeline(?:Live|Compare)?Page-/.test(new URL(request.url()).pathname))timelineRequests.push(request.url());
  });
  for(const prefix of ["","/en","/ja"]){
   for(const route of ["/timeline","/timeline/compare","/timeline/live"]){
    await timeline.goto(origin+prefix+route,{waitUntil:"domcontentloaded"});
    await timeline.waitForURL(url=>url.pathname.replace(/\/$/,"")===prefix+"/explore",{timeout:15000});
    await timeline.locator(".crew-explore-grid").waitFor({state:"visible",timeout:15000});
    assert.equal(await timeline.locator(".timeline-page,.timeline-live").count(),0);
    assert.equal(await timeline.locator('a[href*="/timeline"]').count(),0);
   }
  }
  assert.deepEqual(timelineRequests,[],"Retired Timeline must not fetch its assets or route chunks");
  assert.deepEqual(timelineErrors,[],"Retired route redirects must not report errors");
  await timeline.close();
  process.stdout.write("PASS retired Timeline URLs redirect to Explore without loading Timeline\n");
  // Regression: a cold first click from Home can fail to download the lazy
  // Crew Play module on a flaky connection or during a Pages deployment.
  // Recover with a single full-document refresh instead of leaving a blank app.
  const retryContext=await browser.newContext({viewport:{width:390,height:844}});
  await retryContext.addInitScript(()=>localStorage.setItem("crew_onboarding_web_v1","existing"));
  const retryPage=await retryContext.newPage();
  let gameChunkRequests=0,failNextGameChunk=false,failedGameChunk="";
  await retryPage.route(/\/assets\/[^/]+\.js(?:\?.*)?$/,async route=>{
   const url=route.request().url();
   if(failNextGameChunk&&!failedGameChunk)failedGameChunk=url;
   if(url!==failedGameChunk){await route.continue();return;}
   gameChunkRequests++;
   if(gameChunkRequests===1)await route.abort("failed");
   else await route.continue();
  });
  await retryPage.goto(origin+"/",{waitUntil:"networkidle"});
  await retryPage.locator('.crew-portal-tab[data-mode="play"]').waitFor({state:"visible"});
  await retryPage.locator('.crew-portal-tab[data-mode="play"]').click();
  failNextGameChunk=true;
  await retryPage.locator(".crew-portal-cta").click();
  await retryPage.waitForURL(url=>url.pathname.replace(/\/$/,"")==="/games/1a2b",{timeout:20000});
  await retryPage.locator("#crew-number").waitFor({state:"visible",timeout:20000});
  assert.ok(gameChunkRequests>=2,"A failed game chunk must recover with a fresh document");
  assert.equal(new URL(retryPage.url()).pathname.replace(/\/$/,""),"/games/1a2b","Recovered click stays on 1A2B");
  assert.equal(await retryPage.getByText("頁面暫時無法載入").count(),0,"No persistent blank/error screen");
  await retryContext.close();
  process.stdout.write("PASS recover first Home-to-1A2B chunk fetch failure\n");
  // Version details only render within Settings, not as a fixed overlay.
  for (const route of ["/settings", "/en/settings"]) {
    const page=await context.newPage();
    const errors=[];
    checkConsole(page,errors);
    await page.goto(origin+route,{waitUntil:"domcontentloaded",timeout:30000});
    const card=page.locator(".crew-build-section");
    await card.waitFor({state:"visible",timeout:15000});
    assert.equal(await page.locator(".crew-build-section").count(),1,"One settings build card: "+route);
    const positioning=await card.evaluate(el=>getComputedStyle(el).position);
    assert.notEqual(positioning,"fixed","Settings version card must follow page layout");
    await card.locator(".crew-build-toggle").click();
    assert.ok(await card.locator("#crew-build-details").isVisible(),"Build details should expand on "+route);
    const fields=await card.locator("#crew-build-details dt").allTextContents();
    assert.deepEqual(fields,route.startsWith("/en")?["Build time","Version"]:["建置時間","版本"],
      "Only build time and version should be visible on "+route);
    assert.equal(await card.locator(".crew-build-status,.crew-build-dot").count(),0,
      "Update status must not appear on "+route);
    assert.equal(await card.locator(".crew-build-heading small").count(),0,
      "Environment badge must not appear on "+route);
    assert.deepEqual(errors,[],"Settings page error on "+route);
    await page.close();
    process.stdout.write("PASS settings-only build version "+route+"\n");
  }
  const sitemap=readFileSync("dist/sitemap.xml","utf8");
  const researchRoutes=[...sitemap.matchAll(/<loc>https:\/\/www\.3sssi\.com(\/research\/\d{4}-\d{2}-\d{2}\/[^<]+)<\/loc>/g)].map(x=>x[1]);
  const discovery=JSON.parse(readFileSync("dist/briefings/discovery.json","utf8"));
  const samples=researchRoutes.length?researchRoutes.slice(0,3):Object.keys(discovery).slice(0,3);
  assert.ok(samples.length>0,"public Research needs at least one article");
  for(const route of samples){
   const errors=[];
   const page=await context.newPage();
   checkConsole(page,errors);
   const response=await page.goto(origin+route,{waitUntil:"domcontentloaded",timeout:30000});
   assert.equal(response?.status(),200,"article route should serve real HTML: "+route);
   const article=page.locator("article.briefing-detail");
   await article.waitFor({state:"visible",timeout:15000});
   assert.ok(await article.locator("h1").textContent(),"article title missing: "+route);
   assert.ok(await article.locator("a[href^='https://']").count(),"article must cite public source: "+route);
   const expectedRelated=discovery[route]||[];
   if(expectedRelated.length){
    assert.equal(await article.locator(".briefing-discovery-group ul a").count(),expectedRelated.length,"related links must survive SSG hydration: "+route);
   }
   await page.waitForTimeout(180);
   assert.deepEqual(errors,[],"hydration mismatch on research article "+route);
   await page.close();
   process.stdout.write("PASS indexed research article "+route+"\\n");
  }
  for(const route of ["/games/","/en/games/"]){
   const page=await context.newPage(),errors=[];checkConsole(page,errors);
   const response=await page.goto(origin+route,{waitUntil:"domcontentloaded",timeout:30000});
   assert.equal(response?.status(),200,"Crew Play localized SSG must serve 200: "+route);
   await page.locator(".crew-play-game-card").first().waitFor({timeout:15000});
   assert.equal(await page.locator(".crew-play-game-card").count(),7,"All current Crew Play games must be visible: "+route);
   assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),"https://www.3sssi.com"+route);
   assert.deepEqual(errors,[],"Crew Play localized SSG must hydrate cleanly: "+route);
   await page.close();
  }
  process.stdout.write("PASS Crew Play bilingual SSG seven-game directory\\n");
  // A real SPA soft navigation must not turn a page into a second marketing site.
  const home=await context.newPage();
  await home.goto(origin+"/",{waitUntil:"domcontentloaded"});
  // Homepage entry points are intentionally small: no redundant second product directory.
  await home.locator(".crew-home-portal").waitFor({state:"visible",timeout:15000});
  assert.equal(await home.locator(".crew-home-products").count(),0,"Remove the redundant product grid");
  assert.equal(await home.locator(".crew-home-world-explore-card").count(),2,"Fortune and Timeline stay discoverable");
  assert.equal(await home.locator(".crew-home-android").getAttribute("open"),null,"Android downloads are collapsed");
  await home.setViewportSize({width:390,height:844});
  const dailyGame=home.locator(".crew-home-game-pick-action");
  await dailyGame.waitFor({state:"visible",timeout:15000});
  const route=await dailyGame.getAttribute("href");
  assert.match(route||"",/^\/games\/(1a2b|connect4|reversi)$/,"Daily game must have a safe known destination");
  await dailyGame.click();
  await home.waitForURL(url=>url.pathname===route);
  await home.goto(origin+"/",{waitUntil:"domcontentloaded"});
  await home.setViewportSize({width:1280,height:800});
  // Global navigation now groups user intent instead of showing product names.
  const globalTabs=home.locator(".global-nav a.navitem");
  assert.equal(await globalTabs.count(),4,"Crew primary navigation must have four tabs");
  for(const target of ["/","/chat","/learn","/me"])
   assert.equal(await home.locator('.global-nav a[href="'+target+'"]').count(),1,"Missing "+target);
  await home.locator('.global-nav a[href="/learn"]').click();
  await home.waitForURL(url=>url.pathname.replace(/\/$/,"")==="/learn");
  await home.locator("header.app-header").waitFor({state:"visible"});
  await home.locator(".crew-section-heading h1").waitFor({state:"visible",timeout:15000});
  assert.ok(await home.locator(".crew-section-heading h1").textContent(),"Navigation did not render Learn");
  assert.equal(await home.locator('.global-nav a[href="/explore"]').count(),0,"Explore is no longer a primary tab");
  await home.locator('.global-nav a[href="/"]').click();
  await home.locator('.kdh-shortcut-fortune[href="/fortune"]').waitFor({state:"visible",timeout:15000});
  assert.equal(await home.locator(".daily-quote").count(),0,"Home no longer mounts daily fortune");
  await home.locator('.global-nav a[href="/me"]').click();
  await home.waitForURL(url=>url.pathname.replace(/\/$/,"")==="/me");
  await home.locator('a[href="/explore/translate"]').waitFor({state:"visible",timeout:15000});
  await home.goto(origin+"/explore/",{waitUntil:"domcontentloaded"});
  await home.locator('.crew-explore-grid a[href="/fortune"]').waitFor({state:"visible",timeout:15000});
  assert.equal(await home.locator(".crew-explore-grid .crew-explore-tile").count(),1);
  for(const destination of ["/circle","/discover","/souls","/explore/translate"])
   assert.equal(await home.locator('.crew-explore-grid a[href="'+destination+'"]').count(),0,"Legacy Explore must not expose "+destination);
  for(const viewport of [{width:390,height:844},{width:1280,height:800}]){
   await home.setViewportSize(viewport);
   assert.ok(await home.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),"Legacy Explore must not overflow");
  }
  await home.goto(origin+"/souls/",{waitUntil:"domcontentloaded"});
  await home.waitForURL(url=>url.pathname==="/",{timeout:15000});
  await home.setViewportSize({width:390,height:844});
  assert.equal(await home.locator(".crew-mobile-dock a").count(),4);
  await home.locator('.cmh-app[href="/fortune"]').waitFor({state:"visible",timeout:15000});
  assert.equal(await home.locator(".daily-quote").count(),0,"Mobile Home no longer mounts daily fortune");

  await home.close();
  process.stdout.write("PASS React client navigation\n");
  // BrowserRouter deep-link refresh uses root SPA fallback rather than SSG hydration.
  const deep=await context.newPage();
  const deepErrors=[];
  checkConsole(deep,deepErrors);
  await deep.setViewportSize({width:390,height:844});
  for(const [legacy,target] of [["/teacher/roles?mode=friends","/chat"],["/teacher/roles?mode=teacher","/learn"],["/teacher/roles","/learn"]]){
   await deep.goto(origin+legacy,{waitUntil:"domcontentloaded"});
   await deep.waitForURL(url=>url.pathname.replace(/\/$/,"")===target,{timeout:15000});
   await deep.locator("header.app-header").waitFor({state:"visible",timeout:15000});
  }
  await deep.goto(origin+"/chat",{waitUntil:"domcontentloaded"});
  await deep.locator(".crew-section-chat .crew-chat-heading-all").click();
  await deep.locator(".friends-search").waitFor({state:"visible",timeout:15000});
  assert.equal(new URL(deep.url()).pathname.replace(/\/$/,""),"/chat");
  await deep.locator(".crew-friends-back").click();
  await deep.locator(".crew-section-chat .crew-chat-heading-all").waitFor({state:"visible",timeout:15000});
  await deep.reload({waitUntil:"domcontentloaded"});
  await deep.waitForFunction(()=>!document.documentElement.classList.contains("crew-dynamic-route"),null,{timeout:15000});
  assert.deepEqual(deepErrors,[],"Deep route should render without hydration mismatch");
  await deep.close();
  process.stdout.write("PASS deep-link refresh\n");
  // Crew Play: exercise the actual built game routes, moves and local puzzle state.
  const play=await context.newPage();
  const playErrors=[];
  checkConsole(play,playErrors);
  await play.goto(origin+"/games",{waitUntil:"domcontentloaded",timeout:30000});
  await play.locator(".crew-play-game-card").first().waitFor({state:"visible",timeout:15000});
  const activeGameLinks=await play.locator(".crew-play-game-card").evaluateAll(cards=>cards.map(card=>new URL(card.href).pathname).sort());
  assert.deepEqual(activeGameLinks,["1a2b","connect4","crazy-court","friend-gomoku","nonsense","reversi"].map(id=>"/games/"+id).sort());
  await play.goto(origin+"/games/connect4",{waitUntil:"domcontentloaded"});
  await play.locator(".crew-connect-slot:enabled").first().waitFor({timeout:15000});
  assert.equal(await play.locator(".crew-connect-slot").count(),42);
  await play.locator(".crew-connect-slot:enabled").first().click();
  await play.locator(".crew-connect-disc.player").first().waitFor({timeout:5000});
  await play.locator(".crew-connect-disc.computer").first().waitFor({timeout:5000});
  await play.goto(origin+"/games/reversi",{waitUntil:"domcontentloaded"});
  await play.locator(".crew-reversi-cell.can-play").first().waitFor({timeout:15000});
  assert.equal(await play.locator(".crew-reversi-cell").count(),64);
  await play.locator(".crew-reversi-cell.can-play").first().click();
  await play.locator(".crew-reversi-disc.white").nth(1).waitFor({timeout:5000});
  for(const id of ["twenty-questions","mystery","number-bomb","memory","taboo"]){
   await play.goto(origin+"/games/"+id,{waitUntil:"domcontentloaded"});
   await play.waitForURL(url=>url.pathname.replace(/\/$/,"")==="/games");
   await play.locator(".crew-play-game-card").first().waitFor({state:"visible",timeout:15000});
   assert.equal(await play.locator(".crew-play-voice-entrance").count(),0,"Retired game cannot start voice");
  }
  // Actual built-app browser interactions at desktop and 390px phone widths.
  // These run in Chromium without a Gemini key or a microphone.
  for(const width of [1280,390]){
   const mini=await context.newPage();
   const errors=[];
   checkConsole(mini,errors);
   await mini.setViewportSize({width,height:844});
   await mini.goto(origin+"/games/1a2b",{waitUntil:"domcontentloaded"});
   await mini.locator("#crew-number").waitFor({state:"visible",timeout:15000});
   assert.equal(await mini.locator(".game-voice-dock,.crew-play-voice-entrance").count(),0,"1A2B must not mount voice controls");
   mini.on("dialog",dialog=>dialog.accept());
   await mini.getByRole("button",{name:/遊戲設定/}).click();
   await mini.getByRole("button",{name:"3 位"}).click();
   await mini.getByRole("button",{name:"Close / 關閉"}).click();
   await mini.locator("#crew-number").fill("123");
   await mini.locator(".crew-mini-input-row button[type=submit]").click();
   await mini.locator(".crew-mini-number-history li").first().waitFor({state:"visible",timeout:5000});
   assert.equal(await mini.locator(".crew-mini-number-history li").count(),1,"1A2B offline A/B turn");
   await mini.getByRole("button",{name:"撤銷上一筆"}).click();
   assert.equal(await mini.locator(".crew-mini-number-history li").count(),0,"1A2B undo turn");
   await mini.getByRole("button",{name:/遊戲設定/}).click();
   await mini.getByRole("button",{name:"朋友猜我的數字"}).click();
   await mini.getByRole("button",{name:"Close / 關閉"}).click();
   await mini.getByRole("button",{name:"回報結果"}).click();
   await mini.locator(".crew-mini-number-history li").first().waitFor({state:"visible",timeout:5000});
   assert.equal(await mini.locator(".crew-mini-number-history li").count(),1,"1A2B reverse feedback");
   const bounds=await mini.evaluate(()=>({
    scrollWidth:document.documentElement.scrollWidth,
    viewport:window.innerWidth,
    panelRight:document.querySelector(".crew-mini-panel")?.getBoundingClientRect().right||0
   }));
   assert.ok(bounds.scrollWidth<=bounds.viewport+1,"No horizontal overflow at "+width+"px: "+JSON.stringify(bounds));
   assert.ok(bounds.panelRight<=bounds.viewport+1,"Game panel fits "+width+"px viewport");
   assert.deepEqual(errors,[],"No runtime errors at "+width+"px");
   await mini.close();
   process.stdout.write("PASS offline 1A2B desktop/mobile "+width+"px\\n");
  }
  // Gomoku: column letters and row numbers align with the exact rendered stone centers.
  await play.goto(origin+"/games/friend-gomoku",{waitUntil:"domcontentloaded"});
  await play.locator(".friend-gomoku-cell").first().waitFor({state:"visible",timeout:15000});
  assert.equal(await play.locator(".friend-gomoku-cell").count(),225);
  assert.equal(await play.locator(".friend-gomoku-axis-top .friend-gomoku-axis-label").count(),15);
  assert.equal(await play.locator(".friend-gomoku-axis-left .friend-gomoku-axis-label").count(),15);
  assert.deepEqual(await play.locator(".friend-gomoku-axis-top .friend-gomoku-axis-label").allTextContents(),
    "ABCDEFGHIJKLMNO".split(""));
  assert.deepEqual(await play.locator(".friend-gomoku-axis-left .friend-gomoku-axis-label").allTextContents(),
    Array.from({length:15},(_,i)=>String(i+1)));
  async function coordinateError(){
   return play.evaluate(()=>{
    const letters=[...document.querySelectorAll(".friend-gomoku-axis-top .friend-gomoku-axis-label")];
    const numbers=[...document.querySelectorAll(".friend-gomoku-axis-left .friend-gomoku-axis-label")];
    return ["A1","H10","J7","O15"].map(coordinate=>{
     const cell=document.querySelector('[data-coordinate="'+coordinate+'"]');
     if(!cell)return Infinity;
     const x=coordinate.charCodeAt(0)-65,y=Number(coordinate.slice(1))-1;
     const c=cell.getBoundingClientRect(),a=letters[x].getBoundingClientRect(),b=numbers[y].getBoundingClientRect();
     return Math.max(Math.abs(c.x+c.width/2-a.x-a.width/2),Math.abs(c.y+c.height/2-b.y-b.height/2));
    });
   });
  }
  assert.ok((await coordinateError()).every(delta=>delta<1.5),"Desktop coordinate labels must be centered on stones");
  await play.setViewportSize({width:390,height:844});
  assert.ok((await coordinateError()).every(delta=>delta<1.5),"Mobile coordinate labels must remain aligned");
  await play.locator('[data-coordinate="H10"]').click();
  await play.locator('[data-coordinate="H10"] .friend-gomoku-stone.black').waitFor({timeout:5000});
  process.stdout.write("PASS Gomoku coordinate guides on desktop and mobile\\n");
  // A configured BYOK key must not activate a voice session in any local board game.
  for(const gameName of ["friend-gomoku","connect4","reversi"]){
   const local=await context.newPage(),errors=[];
   checkConsole(local,errors);
   await local.addInitScript(()=>{
    try{localStorage.setItem("crew_gemini_api_key","mock-key-for-browser-smoke")}catch{}
    window.__gameVoiceSessions=0;
    window.CrewAI={};window.CrewLiveUI={};
    window.CrewLive={Session:class {constructor(){window.__gameVoiceSessions++}}};
   });
   await local.goto(origin+"/games/"+gameName,{waitUntil:"domcontentloaded"});
   const move=gameName==="friend-gomoku"?".friend-gomoku-cell:enabled":gameName==="connect4"?".crew-connect-slot:enabled":".crew-reversi-cell.can-play";
   const piece=gameName==="friend-gomoku"?".friend-gomoku-stone.white":gameName==="connect4"?".crew-connect-disc.computer":".crew-reversi-disc.white";
   await local.locator(move).first().click({timeout:15000});
   await local.locator(piece).nth(gameName==="reversi"?2:0).waitFor({timeout:5000});
   await local.locator(move).first().waitFor({timeout:5000});
   assert.equal(await local.evaluate(()=>window.__gameVoiceSessions),0,"No voice transport with a configured key: "+gameName);
   assert.equal(await local.locator(".game-voice-dock,.friend-gomoku-start-voice,.crew-play-voice-start").count(),0);
   local.on("dialog",dialog=>dialog.accept());
   await local.locator(gameName==="friend-gomoku"?".friend-gomoku-reset":".crew-play-board-actions button").first().click();
   await local.locator(move).first().waitFor({timeout:5000});
   assert.equal(await local.locator(piece).count(),gameName==="reversi"?2:0,"Reset clears the previous round: "+gameName);
   assert.deepEqual(errors,[],"No browser errors for "+gameName);
   await local.close();
   process.stdout.write("PASS "+gameName+" local moves, reset, no voice with key\n");
  }
  assert.deepEqual(playErrors,[],"Crew Play should not throw browser errors");
  await play.close();
  process.stdout.write("PASS Crew Play boards and puzzles\\n");
  await context.close();
  if(process.env.CREW_VISUAL_QA==="1")await captureCrewVisualQA(browser);
 }finally{
  if(browser)await browser.close();
  vite.kill("SIGTERM");
  await sleep(200);
  if(viteErrors&&vite.exitCode&&vite.exitCode!==0)process.stderr.write(viteErrors);
 }
}

run().catch(error=>{console.error(error);process.exitCode=1});
