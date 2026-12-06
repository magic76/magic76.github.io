export type ChineseGroup="pinyin"|"grammar"|"daily"|"travel"|"vocab"|"reading";
export type ChineseLesson={group:ChineseGroup;id:string;title:{zh:string;en:string};explanation:{zh:string;en:string};examples:[string,string,string][]};
export const CHINESE_LESSONS:ChineseLesson[];
