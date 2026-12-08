import test from "node:test";
import assert from "node:assert/strict";
import {book28PagePrompt,labPartPrompt,isRepeatedBookChapter} from "../server/koolo-fortune-lab-core.mjs";

test("new book chapters share grounded editorial guidance in all three modes",()=>{
 const prompts=[
  book28PagePrompt({annual:[{year:2026}]},"p03"),
  labPartPrompt({mode:"tarot",personalYearCalendarYear:2026,personalYear:5},"t13"),
  labPartPrompt({mode:"vedic",lagnaSign:"Aries 牡羊"},"v01")
 ];
 for(const prompt of prompts){
  assert.match(prompt,/本章專屬、可核對的命盤依據/);
  assert.match(prompt,/假設示例/);
  assert.match(prompt,/具體做法/);
  assert.match(prompt,/避免同義反覆/);
  assert.match(prompt,/150 至 280|150–280/);
 }
 assert.match(prompts[1],/2026/);
 assert.match(prompts[1],/流月數 6/);
 assert.match(prompts[2],/Aries 牡羊/);
});

test("checkpoint repetition ignores punctuation and spacing but preserves factual differences",()=>{
 const completed={p03:"甲木日主，重視節奏。2026 年"};
 assert.equal(isRepeatedBookChapter("甲木日主 重視節奏！２０２６年",completed),true);
 assert.equal(isRepeatedBookChapter("甲木日主 重視節奏！2027年",completed),false);
 assert.equal(isRepeatedBookChapter("乙木日主 重視節奏！2026年",completed),false);
 assert.equal(isRepeatedBookChapter("。",{}),false);
 assert.equal(isRepeatedBookChapter("不同內容",undefined),false);
});
