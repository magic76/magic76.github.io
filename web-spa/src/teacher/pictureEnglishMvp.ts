import{PICTURE_ENGLISH_WORDS_A}from"./pictureEnglishCoreLessons";
import{PICTURE_ENGLISH_WORDS_B}from"./pictureEnglishCoreLessonsB";
import{PICTURE_ENGLISH_PREPOSITIONS}from"./pictureEnglishPrepositionLessons";
import{PICTURE_ENGLISH_SEASON2_A}from"./pictureEnglishSeason2LessonsA";
import{PICTURE_ENGLISH_SEASON2_B}from"./pictureEnglishSeason2LessonsB";
import{PICTURE_ENGLISH_SEASON3_A}from"./pictureEnglishSeason3LessonsA";
import{PICTURE_ENGLISH_SEASON3_B}from"./pictureEnglishSeason3LessonsB";
export type {PictureEnglishBlock,PictureEnglishDialogueLine,PictureEnglishLesson} from "./pictureEnglishTypes";
import type {PictureEnglishLesson} from "./pictureEnglishTypes";
import{localizePictureEnglishLesson}from"./pictureEnglishI18n";
import{PICTURE_ENGLISH_ANCHORS}from"./pictureEnglishAnchors";
const lessonOrder=["get","take","make","by-with","to-for","in-on-at","give","go","come","put","keep","let","see","look","want","need","know","think","feel","say","tell","ask","try","use","find","bring","hold","turn","run","move","work","play","help","from","into-vs-out-of","over-vs-under","behind-vs-in-front-of","between","through","about","before-vs-after","of-vs-off"];
const byId=Object.fromEntries([...PICTURE_ENGLISH_WORDS_A,...PICTURE_ENGLISH_WORDS_B,...PICTURE_ENGLISH_PREPOSITIONS].map(lesson=>[lesson.id,lesson])) as Record<string,PictureEnglishLesson>;
export const PICTURE_ENGLISH_SEASON3_LESSONS=[...PICTURE_ENGLISH_SEASON3_A,...PICTURE_ENGLISH_SEASON3_B];
const MERGED_AWAY_LESSON_IDS=new Set(["go","come","see","look","say","tell","make","work","take-off","turn-off","go-back","come-in"]);
const ALL_COURSE_SOURCE=[...lessonOrder.map(id=>byId[id]).filter(Boolean),...PICTURE_ENGLISH_SEASON2_A,...PICTURE_ENGLISH_SEASON2_B,...PICTURE_ENGLISH_SEASON3_LESSONS];
const MERGED_PHRASE_PAIRS:Record<string,{other:string;word:string;core:string;question:string;tip:string}>={
 "put-on":{other:"take-off",word:"put on vs take off",core:"put on＝穿上；take off＝脫下。同一件衣服，動作方向相反。",question:"It's cold outside. Put on or take off your jacket?",tip:"穿上 put on；脫下 take off。飛機起飛和休假也是 take off 的其他用法。"},
 "turn-on":{other:"turn-off",word:"turn on vs turn off",core:"turn on＝打開；turn off＝關掉。同一個開關，狀態相反。",question:"Before bed, what do you turn off?",tip:"開啟用 turn on；關閉用 turn off。代名詞放中間：turn it on / turn it off。"},
 "come-back":{other:"go-back",word:"come back vs go back",core:"come back＝回到說話者這邊；go back＝回到別處。先看回去的方向相對於誰。",question:"Are you coming back here or going back home?",tip:"回到我這裡用 come back；回到別處用 go back。"},
 "go-out":{other:"come-in",word:"go out vs come in",core:"go out＝從裡面往外；come in＝從外面往裡。站在門口看方向。",question:"I'm inside. Do you go out or come in?",tip:"離開裡面用 go out；朝說話者進來用 come in。"}
};
export const PICTURE_ENGLISH_LESSONS:PictureEnglishLesson[] = ALL_COURSE_SOURCE.filter(lesson=>!MERGED_AWAY_LESSON_IDS.has(lesson.id)).map(lesson=>{
 const pair=MERGED_PHRASE_PAIRS[lesson.id],other=pair&&ALL_COURSE_SOURCE.find(item=>item.id===pair.other);
 const blocks=pair&&other?[lesson.blocks[0],other.blocks[0],lesson.blocks[1]]:lesson.blocks;
 const dialogue=pair&&other?[lesson.dialogue[0],lesson.dialogue[1],other.dialogue[0],other.dialogue[1]]:lesson.dialogue;
 const combined=pair?{...lesson,word:pair.word,core:pair.core,firstQuestion:pair.question,blocks,dialogue,tip:pair.tip,correct:blocks[0].example+" / "+blocks[1].example,incorrect:null}:lesson;
 return PICTURE_ENGLISH_ANCHORS[lesson.id]?{...combined,anchor:PICTURE_ENGLISH_ANCHORS[lesson.id]}:combined;
});
export const PICTURE_ENGLISH_WORD_LESSONS=PICTURE_ENGLISH_LESSONS.filter(lesson=>lesson.group==="words");
export const PICTURE_ENGLISH_PREPOSITION_LESSONS=PICTURE_ENGLISH_LESSONS.filter(lesson=>lesson.group==="prepositions");
export const PICTURE_ENGLISH_PHRASAL_VERB_LESSONS=PICTURE_ENGLISH_LESSONS.filter(lesson=>lesson.group==="phrasalVerbs");
export const PICTURE_ENGLISH_UNDERSTANDING_LESSONS=PICTURE_ENGLISH_LESSONS.filter(lesson=>lesson.group==="understanding");
export const PICTURE_ENGLISH_PROGRESS_KEY="koolo.picture-english.progress.v1";
export type PictureEnglishProgress={completed:string[];last:string};
export function readPictureEnglishProgress():PictureEnglishProgress{try{const value=JSON.parse(localStorage.getItem(PICTURE_ENGLISH_PROGRESS_KEY)||"{}"),aliases:Record<string,string>={"get-up":"wake-up",go:"come-vs-go",come:"come-vs-go",see:"see-watch-look",look:"see-watch-look",say:"say-vs-tell",tell:"say-vs-tell",make:"make-vs-do",work:"job-vs-work","take-off":"put-on","turn-off":"turn-on","go-back":"come-back","come-in":"go-out"},last=aliases[value.last]||value.last,completed=Array.isArray(value.completed)?[...new Set<string>((value.completed as unknown[]).filter((id):id is string=>typeof id==="string"&&PICTURE_ENGLISH_LESSONS.some(lesson=>lesson.id===id)))]:[];return{completed,last:PICTURE_ENGLISH_LESSONS.some(lesson=>lesson.id===last)?last:PICTURE_ENGLISH_LESSONS[0].id}}catch{return{completed:[],last:PICTURE_ENGLISH_LESSONS[0].id}}}
export function getNextPictureEnglishLesson(progress:PictureEnglishProgress){const completed=new Set(progress.completed),resume=PICTURE_ENGLISH_LESSONS.find(lesson=>lesson.id===progress.last&&!completed.has(lesson.id));return resume||PICTURE_ENGLISH_LESSONS.find(lesson=>!completed.has(lesson.id))||PICTURE_ENGLISH_LESSONS[0]}
export const PICTURE_ENGLISH_TEACHING_RULES="[PICTURE ENGLISH TEACHING] Teach through the scene and spatial/action image, not a Chinese-English translation list. Respond to what they said first. When moving to another chunk, reuse their person, object or situation. Ask about one detail without saying its answer. Accept a short answer and model the full phrase naturally. After modeling, give one clear next turn: invite the learner to change just one detail, with a short starter if helpful. Do not expect an echo unless you explicitly ask them to repeat. Then wait. Keep teaching at their pace without a turn quota; wrap up only when they ask to stop. Treat the next-scene preview as optional, never as a required ending. Use the existing transcript feedback tool only for a real error or a clearly useful natural alternative. Never label a valid chunk as wrong or put a usage explanation in a correction. Teach usage contrasts in a neutral visual table.";
export function pictureEnglishMaterial(id:string,locale="zh-TW"){const lesson=PICTURE_ENGLISH_LESSONS.find(item=>item.id===id);if(!lesson)return null;const localized=localizePictureEnglishLesson(lesson,locale);return{picture:true,titleEn:"English tips: "+lesson.word,titleZh:"英文小技巧："+lesson.word,returnHref:"/teacher/course/picture-english?lesson="+lesson.id,opening:"[PICTURE ENGLISH OPENING] Ask the learner this one question, then wait. Do not explain the scene or read the example first. Question: "+lesson.firstQuestion,policy:PICTURE_ENGLISH_TEACHING_RULES+" Teacher focus (private, do not recite): "+localized.teacherPoint+" Full lesson notes (private): "+JSON.stringify({...lesson,core:localized.core,blocks:localized.blocks,tip:localized.tip,nextHook:localized.nextHook,teacherPoint:localized.teacherPoint})}}
