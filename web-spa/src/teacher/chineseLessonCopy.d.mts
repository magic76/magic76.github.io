import type {ChineseLesson,ChineseGroup} from "./chineseLessons.mjs";
export type ChineseMaterialLanguage="zh-TW"|"zh-CN"|"ja"|"en";
export function chineseMaterialLanguage(native:string):ChineseMaterialLanguage;
export function chineseLessonCopy(lesson:ChineseLesson,language:string):{title:string;explanation:string;glosses:string[]};
export const chineseGroupOrder:ChineseGroup[];
export function chineseLearningOrder(lessons:ChineseLesson[]):ChineseLesson[];
