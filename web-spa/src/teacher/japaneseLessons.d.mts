export type JapaneseGroup="kana"|"grammar"|"travel"|"daily"|"vocab"|"reading";
export type JapaneseCopy={zh:string;en:string;ja:string};
export type JapaneseLesson={group:JapaneseGroup;id:string;title:JapaneseCopy;explanation:JapaneseCopy;kana:string;examples:[string,string,string][]};
export const JAPANESE_LESSONS:JapaneseLesson[];
