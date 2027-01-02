// Build-only projection. Never ship the lesson catalog or the full dialogue scripts.
import {PICTURE_ENGLISH_LESSONS} from "../web-spa/src/teacher/pictureEnglishMvp";
import {wordStories} from "../web-spa/src/teacher/duckWordStories";

const line=wordStories.think.find(([en])=>en==="Take your time.");
if(!line)throw Error("Missing take dialogue");
const scenarios=[{
 slug:"take", prompt:line[0], meaning:line[1], speaker:"店員",
 hook:"每個字都聽懂了，卻不知道該怎麼回？",
 detail:"雨衣穿好了，傘卻在漏水。店員指著座位說…",
 choices:["請把時鐘拿走",line[1].replace("。","")+"，不急","請告訴我幾點了"],
 answer:1, reactions:["小鴨抱著店裡的時鐘，正要溜出門。","小鴨鬆了口氣，坐下喝了口熱咖啡。","小鴨看了看光禿禿的翅膀。手錶呢？"],
 insight:"把時間拿來用", reply:"I'll take a seat."
}];
export const landings=scenarios.map(scene=>{
 const lesson=PICTURE_ENGLISH_LESSONS.find(item=>item.id===scene.slug);
 if(!lesson?.anchor||lesson.blocks.length<3)throw Error("Incomplete lesson: "+scene.slug);
 const {word,core,anchor:{story,image},blocks}=lesson;
 return {...scene,word,core,story,image,blocks:blocks.slice(1,3).map(({text,cue})=>({text,cue})),
  title:scene.prompt+" 是什麼意思？｜Koolo 小鴨英文",path:"/learn/"+scene.slug};
});
