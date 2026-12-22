import{PICTURE_ENGLISH_LOCALE_JA_A}from"./pictureEnglishLocaleJAA";
import{PICTURE_ENGLISH_LOCALE_JA_B}from"./pictureEnglishLocaleJAB";
import{PICTURE_ENGLISH_LOCALE_KO_A}from"./pictureEnglishLocaleKOA";
import{PICTURE_ENGLISH_LOCALE_KO_B}from"./pictureEnglishLocaleKOB";
import{PICTURE_ENGLISH_SEASON3_LOCALE_JA_A}from"./pictureEnglishSeason3LocaleJAA";
import{PICTURE_ENGLISH_SEASON3_LOCALE_JA_B}from"./pictureEnglishSeason3LocaleJAB";
import{PICTURE_ENGLISH_SEASON3_LOCALE_KO_A}from"./pictureEnglishSeason3LocaleKOA";
import{PICTURE_ENGLISH_SEASON3_LOCALE_KO_B}from"./pictureEnglishSeason3LocaleKOB";
import{PICTURE_ENGLISH_SEASON3_INTROS}from"./pictureEnglishSeason3Intros";
import{getPictureEnglishIntro}from"./pictureEnglishIntros";
import type{PictureEnglishLesson}from"./pictureEnglishTypes";
const ja:Record<string,LessonLocale>={...PICTURE_ENGLISH_LOCALE_JA_A,...PICTURE_ENGLISH_LOCALE_JA_B,...PICTURE_ENGLISH_SEASON3_LOCALE_JA_A,...PICTURE_ENGLISH_SEASON3_LOCALE_JA_B};
const ko:Record<string,LessonLocale>={...PICTURE_ENGLISH_LOCALE_KO_A,...PICTURE_ENGLISH_LOCALE_KO_B,...PICTURE_ENGLISH_SEASON3_LOCALE_KO_A,...PICTURE_ENGLISH_SEASON3_LOCALE_KO_B};
type LessonLocale={core:string;cues:readonly string[];tip:string;nextHook:string;teacherPoint:string;intro:string};
const localized=(locale:string)=>locale.startsWith("ja")?ja:locale.startsWith("ko")?ko:null;
export function localizePictureEnglishLesson<T extends PictureEnglishLesson>(lesson:T,locale:string):T{const data=localized(locale)?.[lesson.id] as LessonLocale|undefined;if(!data)return lesson;return{...lesson,core:data.core,blocks:lesson.blocks.map((block,index)=>({...block,cue:data.cues[index]||block.cue})),tip:data.tip,nextHook:data.nextHook,teacherPoint:data.teacherPoint}}
export function getLocalizedPictureEnglishIntro(id:string,locale:string){const lang=locale.startsWith("ja")?"ja":locale.startsWith("ko")?"ko":locale.startsWith("en")?"en":"zh";if(lang==="ja"||lang==="ko"){const data=localized(lang)?.[id] as LessonLocale|undefined;if(data)return data.intro}return PICTURE_ENGLISH_SEASON3_INTROS[id as keyof typeof PICTURE_ENGLISH_SEASON3_INTROS]?.[lang as "zh"|"en"]||getPictureEnglishIntro(id,locale)}
