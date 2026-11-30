import {topicCourseQuiz} from "./topicCourseQuizzes";
import {confusingWordsTopic} from "./confusingWords";
import type {SelfStudyQuestion} from "./selfStudyQuiz";
type MixedRow=[id:string,level:"A1"|"A2"|"B1"|"B2",theme:"daily"|"time"|"work",titleZh:string,titleEn:string,grammarId:string,wordId:string];
export type MixedQuizSet={id:string;level:MixedRow[1];theme:MixedRow[2];titleZh:string;titleEn:string;grammarId:string;wordId:string;grammarLevel:string;wordLevel:string;questions:readonly SelfStudyQuestion[]};
const rows:MixedRow[]=[["quantity","A1","daily","數量與可數名詞","Quantity and nouns","grammar_a1_nouns","much-many"],["work-routines","A2","work","工作與日常習慣","Work and routines","grammar_a1_present","job-work"],["past-conversations","A2","daily","過去式與轉述用詞","Past conversations","grammar_a2_past","say-tell"],["polite-requests","A2","daily","禮貌請求與借貸","Polite requests","grammar_a2_modals","borrow-lend"],["directions","A2","daily","方向與介系詞","Directions and prepositions","grammar_a1_prepositions","bring-take"],["observing","A2","daily","正在進行與觀察","Actions and observation","grammar_a2_continuous","look-see-watch"],["planning","A2","time","未來計畫與固定搭配","Plans and collocations","grammar_a2_future","make-do"],["reporting","B1","work","間接引語與溝通","Reported speech and communication","grammar_b1_reported","speak-talk"],["experiences","B1","time","完成式與時間表達","Experiences and time","grammar_b1_perfect-past","since-for"],["evidence","B2","work","審慎論述與影響","Cautious claims and effects","grammar_b2_hedging","affect-effect"]];
export const MIXED_QUIZ_SETS:readonly MixedQuizSet[]=rows.map(([id,level,theme,titleZh,titleEn,grammarId,wordId])=>{
 const grammar=topicCourseQuiz(grammarId),word=confusingWordsTopic(wordId),words=word?.questions||[];
 const questions=grammar.flatMap((q,i)=>words[i]?[q,words[i]]:[q]);
 return {id,level,theme,titleZh,titleEn,grammarId,wordId,grammarLevel:grammarId.split("_")[1].toUpperCase(),wordLevel:word?.level||"",questions};
});
export function mixedQuizSet(id:string){return MIXED_QUIZ_SETS.find(item=>item.id===id)}
export function filterMixedQuizSets(level:string,theme:string){return MIXED_QUIZ_SETS.filter(item=>(level==="all"||item.level===level)&&(theme==="all"||item.theme===theme))}
