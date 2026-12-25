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
export const PICTURE_ENGLISH_LESSONS:PictureEnglishLesson[]=[...lessonOrder.map(id=>byId[id]).filter(Boolean),...PICTURE_ENGLISH_SEASON2_A,...PICTURE_ENGLISH_SEASON2_B,...PICTURE_ENGLISH_SEASON3_LESSONS].map(lesson=>PICTURE_ENGLISH_ANCHORS[lesson.id]?{...lesson,anchor:PICTURE_ENGLISH_ANCHORS[lesson.id]}:lesson);
export const PICTURE_ENGLISH_WORD_LESSONS=PICTURE_ENGLISH_LESSONS.filter(lesson=>lesson.group==="words");
export const PICTURE_ENGLISH_PREPOSITION_LESSONS=PICTURE_ENGLISH_LESSONS.filter(lesson=>lesson.group==="prepositions");
export const PICTURE_ENGLISH_PHRASAL_VERB_LESSONS=PICTURE_ENGLISH_LESSONS.filter(lesson=>lesson.group==="phrasalVerbs");
export const PICTURE_ENGLISH_UNDERSTANDING_LESSONS=PICTURE_ENGLISH_LESSONS.filter(lesson=>lesson.group==="understanding");
export const PICTURE_ENGLISH_PROGRESS_KEY="koolo.picture-english.progress.v1";
export type PictureEnglishProgress={completed:string[];last:string};
export function readPictureEnglishProgress():PictureEnglishProgress{try{const value=JSON.parse(localStorage.getItem(PICTURE_ENGLISH_PROGRESS_KEY)||"{}");return{completed:Array.isArray(value.completed)?value.completed.filter((id:string)=>PICTURE_ENGLISH_LESSONS.some(lesson=>lesson.id===id)):[],last:PICTURE_ENGLISH_LESSONS.some(lesson=>lesson.id===value.last)?value.last:PICTURE_ENGLISH_LESSONS[0].id}}catch{return{completed:[],last:PICTURE_ENGLISH_LESSONS[0].id}}}
export function getNextPictureEnglishLesson(progress:PictureEnglishProgress){const completed=new Set(progress.completed),resume=PICTURE_ENGLISH_LESSONS.find(lesson=>lesson.id===progress.last&&!completed.has(lesson.id));return resume||PICTURE_ENGLISH_LESSONS.find(lesson=>!completed.has(lesson.id))||PICTURE_ENGLISH_LESSONS[0]}
export const PICTURE_ENGLISH_TEACHING_RULES="[PICTURE ENGLISH TEACHING] Teach through the scene and spatial/action image, not a Chinese-English translation list. Respond to what they said first. When moving to another chunk, reuse their person, object or situation. Ask about one detail without saying its answer. Accept a short answer and model the full phrase naturally. After modeling, give one clear next turn: invite the learner to change just one detail, with a short starter if helpful. Do not expect an echo unless you explicitly ask them to repeat. Then wait. Keep teaching at their pace without a turn quota; wrap up only when they ask to stop. Treat the next-scene preview as optional, never as a required ending. Use the existing transcript feedback tool only for a real error or a clearly useful natural alternative. Never label a valid chunk as wrong or put a usage explanation in a correction. Teach usage contrasts in a neutral visual table.";
export function pictureEnglishMaterial(id:string,locale="zh-TW"){const lesson=PICTURE_ENGLISH_LESSONS.find(item=>item.id===id);if(!lesson)return null;const localized=localizePictureEnglishLesson(lesson,locale);return{picture:true,titleEn:"English tips: "+lesson.word,titleZh:"英文小技巧："+lesson.word,returnHref:"/teacher/course/picture-english?lesson="+lesson.id,opening:"[PICTURE ENGLISH OPENING] Ask the learner this one question, then wait. Do not explain the scene or read the example first. Question: "+lesson.firstQuestion,policy:PICTURE_ENGLISH_TEACHING_RULES+" Teacher focus (private, do not recite): "+localized.teacherPoint+" Full lesson notes (private): "+JSON.stringify({...lesson,core:localized.core,blocks:localized.blocks,tip:localized.tip,nextHook:localized.nextHook,teacherPoint:localized.teacherPoint})}}
