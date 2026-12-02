import {use} from "react";
import {useSearchParams} from "react-router-dom";
import type {CourseLesson} from "./courseTypes";

type CourseApi=typeof import("./courseCatalog")&typeof import("./courseProgress")&typeof import("./courseLocale");
type GrammarApi=typeof import("./grammarExplanation");
let coursePending:Promise<CourseApi>|undefined;
let grammarPending:Promise<GrammarApi>|undefined;
export function loadTeacherCourse(){
 return coursePending??=Promise.all([import("./courseCatalog"),import("./courseProgress"),import("./courseLocale")])
  .then(([catalog,progress,locale])=>({...catalog,...progress,...locale}))
  .catch(error=>{coursePending=undefined;throw error});
}
function loadTeacherGrammar(){
 return grammarPending??=import("./grammarExplanation").catch(error=>{grammarPending=undefined;throw error});
}
export type TeacherCallMaterials={course:CourseLesson|null;courseApi:CourseApi|null;grammarApi:GrammarApi|null};
/** Suspend before mounting the session only when the URL requests actual teaching material. */
export function useTeacherCallMaterials():TeacherCallMaterials{
 const [params]=useSearchParams(),lessonId=params.get("lesson"),grammarId=params.get("grammar");
 const courseApi=lessonId?use(loadTeacherCourse()):null;
 const grammarApi=params.get("intent")==="review"&&grammarId?use(loadTeacherGrammar()):null;
 return {course:courseApi?.courseLesson(lessonId||"")??null,courseApi,grammarApi};
}
