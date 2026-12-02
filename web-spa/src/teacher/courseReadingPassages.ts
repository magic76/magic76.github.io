import {COURSE_LESSONS} from "./courseCatalog";
import {readingPassages} from "./readingPassages";

// A course phrase opens the existing pronunciation drill; it does not start or grade a scenario lesson.
const coursePhrases=COURSE_LESSONS.flatMap(lesson=>(lesson.warmupPhrases||[]).map((phrase,index)=>({
 id:"course-"+lesson.id+"-"+index,title:phrase.note||lesson.titleZh,source:lesson.titleZh,
 level:"Practice",seconds:20,focus:phrase.ipa||"pronunciation · rhythm",category:"Scenario",text:phrase.en
})));
export const courseReadingPassages=[...readingPassages,...coursePhrases];
