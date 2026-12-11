import {use,useMemo} from "react";
import {useLocation,useSearchParams} from "react-router-dom";
import {teacherNewsContext} from "../news/newsData";
import {useTeacherStore} from "../store/teacherStore";
import type {CourseLesson} from "./courseTypes";
import {readCustomScenario} from "./customScenario";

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
export type TeacherCallMaterials={course:CourseLesson|null;courseApi:CourseApi|null;grammarApi:GrammarApi|null;news:ReturnType<typeof teacherNewsContext>;customScenario:string|null};
/** Suspend before mounting the session only when the URL requests actual teaching material. */
export function useTeacherCallMaterials():TeacherCallMaterials{
 const [params]=useSearchParams(),lessonId=params.get("lesson"),grammarId=params.get("grammar");
 const {state}=useLocation(),target=useTeacherStore(s=>s.targetLanguage);
 const news=useMemo(()=>teacherNewsContext(params,state,target),[params,state,target]);
 const courseApi=lessonId?use(loadTeacherCourse()):null;
 const grammarApi=params.get("intent")==="review"&&grammarId?use(loadTeacherGrammar()):null;
 return {course:courseApi?.courseLesson(lessonId||"")??null,courseApi,grammarApi,news,customScenario:readCustomScenario(params,state)};
}
