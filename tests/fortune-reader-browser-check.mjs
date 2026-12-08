import assert from "node:assert/strict";
import {reportLabHtml} from "../server/koolo-fortune-lab-html.mjs";

export async function verifyFortuneReader(browser,origin){
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const page=await context.newPage();
 const errors=[];page.on("pageerror",error=>errors.push(String(error)));
 try{
  // Use the actual lab HTML and production static assets. The fixture never
  // calls a real admin endpoint, AI, payment provider or storage.
  await page.route(url=>url.pathname==="/fortune/report-lab",route=>route.fulfill({contentType:"text/html; charset=utf-8",body:reportLabHtml("reader-qa")}));
  await page.route("**/api/fortune/report-lab?*",route=>{
   assert.equal(route.request().method(),"GET");
   return route.fulfill({contentType:"application/json",body:JSON.stringify({items:[]})});
  });
  for(const mode of ["tarot","vedic","bazi"]){
   await page.goto(origin+"/fortune/report-lab?view="+mode+"#sample="+mode,{waitUntil:"domcontentloaded"});
   await page.locator("#previewPageJump").waitFor({state:"visible"});
   assert.equal(await page.locator("#previewPageJump option").count(),28);
   for(let index=0;index<28;index++){
    await page.locator("#previewPageJump").selectOption(String(index));
    const metrics=await page.locator("#bookPages .sheet.is-active").evaluate(el=>({
     h:el.scrollHeight,clientH:el.clientHeight,w:el.scrollWidth,clientW:el.clientWidth,
     overflow:getComputedStyle(el).overflowY,
     footer:el.querySelector("footer").getBoundingClientRect().bottom,
     bottom:el.getBoundingClientRect().bottom
    }));
    assert.ok(metrics.h<=metrics.clientH+2&&metrics.w<=metrics.clientW+2&&metrics.footer<=metrics.bottom+1,
     mode+" p"+(index+1)+" fits without clipping: "+JSON.stringify(metrics));
    assert.notEqual(metrics.overflow,"hidden");
   }
   await page.locator("#previewPageJump").selectOption("1");
   const links=page.locator("#bookPages .sheet.is-active .book-toc-link");
   assert.equal(await links.count(),26);
   await links.first().click();assert.equal(await page.locator("#pageCounter").innerText(),"3 / 28");
   await page.locator("#previewPageJump").selectOption("1");
   await links.last().click();assert.equal(await page.locator("#pageCounter").innerText(),"28 / 28");
   const target=mode==="tarot"?2:mode==="vedic"?6:19;
   await page.locator("#previewPageJump").selectOption(String(target));
   await page.locator("#bookPages .sheet.is-active .bodycopy").first().evaluate(el=>{el.textContent+="長章節驗收內容。".repeat(500)});
   assert.ok(await page.locator("#bookPages .sheet.is-active").evaluate(el=>el.scrollHeight<=el.clientHeight+2&&el.clientHeight>1000),"Long "+mode+" chapter grows naturally");
   if(mode==="tarot"){
    await page.locator("#previewPageJump").selectOption("13");
    assert.equal(await page.locator(".sheet.is-active .book-symbol-card").count(),3);
    await page.locator("#previewPageJump").selectOption("14");
    assert.equal(await page.locator(".sheet.is-active .book-month-progress span").count(),12);
   }
   if(mode==="vedic"){
    await page.locator("#previewPageJump").selectOption("4");
    assert.equal(await page.locator(".sheet.is-active .book-planet-table tbody tr").count(),9);
    assert.equal(await page.locator(".sheet.is-active .book-vedic-natal rect[data-sign]").count(),12);
    await page.locator("#previewPageJump").selectOption("9");
    assert.equal(await page.locator(".sheet.is-active .book-house-wheel.is-mini path[fill='#b89b61']").count(),1);
   }
  }
  await page.setViewportSize({width:1280,height:800});
  await page.locator("#previewPageJump").selectOption("0");
  const cover=await page.locator("#bookPages .sheet.is-active").boundingBox();
  const center=await page.evaluate(()=>document.documentElement.clientWidth/2);
  assert.ok(cover&&cover.height<=800&&Math.abs(cover.x+cover.width/2-center)<5,"Desktop cover fits and centers");
  await page.emulateMedia({media:"print"});
  assert.equal(await page.locator("#bookPages .sheet:visible").count(),27);
  assert.deepEqual(errors,[],"No reader JavaScript errors");
  process.stdout.write("PASS Fortune report reader: all 84 mobile pages, long text, chapter links, visuals, desktop and print\n");
 }finally{await context.close()}
}
