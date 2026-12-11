import type {CourseLesson} from "./courseTypes";
import type {EnglishAssessmentResult} from "./englishAssessmentResult";
import type {placementSummary} from "./coursePlacement";
import type {PlanProgress} from "./personalizedProgress";

export const PERSONALIZED_BATCH_SIZE=5;
const LEVELS=["A1","A2","B1","B2"] as const;
type QuizSummary=ReturnType<typeof placementSummary>;
const PLACEMENT_TOPIC_LESSONS:Record<string,string>={
 be:"grammar_a1_be","present-simple":"grammar_a1_present",plural:"grammar_a1_nouns",
 articles:"grammar_a1_articles",questions:"grammar_a1_questions",prepositions:"grammar_a1_prepositions",
 can:"grammar_a2_modals","past-simple":"grammar_a2_past",future:"grammar_a2_future",
 comparatives:"grammar_a2_compare",quantifiers:"grammar_a1_nouns",modals:"grammar_a2_modals",
 "present-perfect":"grammar_a2_perfect","first-conditional":"grammar_b1_conditionals",
 "second-conditional":"grammar_b1_conditionals",passive:"grammar_b1_passive",
 "relative-clauses":"grammar_b1_relative","reported-speech":"grammar_b1_reported",gerunds:"grammar_b1_gerunds",
 "third-conditional":"grammar_b2_mixed","mixed-conditional":"grammar_b2_mixed",
 concession:"grammar_b2_complex","modal-deduction":"grammar_b2_deduction"
};
const GRAMMAR_FOCUS:Record<string,string[]>={
 basic_sentences:["grammar_a1_be","grammar_a1_present","grammar_a1_questions"],
 tense:["grammar_b1_perfect-past","grammar_a2_past","grammar_a2_future","grammar_a1_present"],
 reasons:["grammar_b2_complex","grammar_b1_conditionals","grammar_a2_modals"],
 clarity:["grammar_b1_relative","grammar_a2_compare","grammar_a1_questions"],
 complex_sentences:["grammar_b2_complex","grammar_b1_relative","grammar_a2_compare"]
};
// Scenario lessons do not have authored CEFR labels. Use accessible starter
// lessons as transfer practice; never assign a fabricated level to them.
const SCENARIOS:Record<string,string[]>={
 basic_sentences:["daily_u1_l1","travel_u1_l1"],
 vocabulary:["travel_u1_l1","services_u1_l1","daily_u1_l1"],
 interaction:["daily_u1_l1","travel_u1_l1","biz_u1_l1"],
 pronunciation:["travel_u1_l1","daily_u1_l1"],
 fluency:["daily_u1_l1","travel_u1_l1"],
 reasons:["daily_u1_l1","teamwork_u1_l1"],
 clarity:["daily_u1_l1","teamwork_u1_l1"],
 complex_sentences:["teamwork_u1_l1","biz_u1_l1"]
};
const STARTERS=["daily_u1_l1","travel_u1_l1","biz_u1_l1","teamwork_u1_l1","tickets_u1_l1","services_u1_l1"];

/** Deterministic first batch from actual authored lessons; no network or AI generation.
 * A skipped quiz item is not a weakness, and a recognition result is not mastery.
 * Grammar uses the lower of observed grammar and overall levels, with optional
 * review of explicitly missed prerequisite topics. Scenarios have no CEFR grade.
 */
export function buildPersonalizedCoursePlan(assessment:EnglishAssessmentResult,quiz:QuizSummary,catalog:CourseLesson[],excluded:ReadonlySet<string>=new Set()):CourseLesson[]{
 const overall=LEVELS.indexOf(assessment.level),grammar=Math.min(overall,LEVELS.indexOf(assessment.grammar));
 if(overall<0||grammar<0)return [];
 const byId=new Map(catalog.filter(lesson=>!excluded.has(lesson.id)).map(lesson=>[lesson.id,lesson]));
 const allowed=(lesson:CourseLesson|undefined)=>Boolean(lesson?.specialty==="grammar"&&!excluded.has(lesson.id)&&lesson.level&&LEVELS.indexOf(lesson.level)<=grammar);
 const missed=quiz.find(skill=>skill.skill==="grammar")?.needsCheck||[];
 const hints=missed.flatMap(item=>PLACEMENT_TOPIC_LESSONS[item.topic]?[PLACEMENT_TOPIC_LESSONS[item.topic]]:[]);
 const focus=assessment.focus.flatMap(skill=>GRAMMAR_FOCUS[skill]||[]);
 const band=catalog.filter(lesson=>allowed(lesson)&&lesson.level===LEVELS[grammar]).map(lesson=>lesson.id);
 const fallback=catalog.filter(lesson=>allowed(lesson)).map(lesson=>lesson.id);
 const grammarFirst=grammar<overall||assessment.focus.some(skill=>["basic_sentences","tense","complex_sentences"].includes(skill))||hints.some(id=>allowed(byId.get(id)));
 const grammarCount=grammarFirst?3:2;
 const grammarIds=[...new Set([...hints,...focus,...band,...fallback])].filter(id=>allowed(byId.get(id))).slice(0,grammarCount);
 const scenarioHints=assessment.focus.flatMap(skill=>SCENARIOS[skill]||[]);
 const defaults=overall>=2?["daily_u1_l1","teamwork_u1_l1","biz_u1_l1"]:["daily_u1_l1","travel_u1_l1","tickets_u1_l1"];
 const scenarioIds=[...new Set([...scenarioHints,...defaults,...STARTERS,...catalog.filter(lesson=>!lesson.specialty).map(lesson=>lesson.id)])].filter(id=>{
  const lesson=byId.get(id);if(!lesson||lesson.specialty)return false;
  const track=catalog.filter(item=>item.trackId===lesson.trackId),index=track.findIndex(item=>item.id===id);
  return index===0||index>0&&track.slice(0,index).every(item=>excluded.has(item.id));
 }).slice(0,PERSONALIZED_BATCH_SIZE-grammarIds.length);
 const ordered=grammarFirst?[...grammarIds,...scenarioIds]:[...scenarioIds,...grammarIds];
 return [...new Set([...ordered,...band,...fallback])].slice(0,PERSONALIZED_BATCH_SIZE).flatMap(id=>{
  const lesson=byId.get(id);return lesson?[lesson]:[];
 });
}

/** Keep a batch stable until every item has real practice evidence. Then issue
 * the next batch, never returning already practised items as new lessons. */
export function selectPersonalizedBatch(assessment:EnglishAssessmentResult,quiz:QuizSummary,catalog:CourseLesson[],progress:PlanProgress){
 const excluded=new Set<string>();let last:CourseLesson[]=[];
 for(let group=1;group<=catalog.length+1;group++){
  const plan=buildPersonalizedCoursePlan(assessment,quiz,catalog,excluded);
  if(!plan.length)return {plan:last,group:Math.max(1,group-1),finished:true};
  if(plan.some(lesson=>!progress[lesson.id]?.practiced))return {plan,group,finished:false};
  last=plan;for(const lesson of plan)excluded.add(lesson.id);
 }
 return {plan:last,group:1,finished:true};
}

/** The home CTA and the full plan must choose the same real lesson. */
export function selectPersonalizedLesson(assessment:EnglishAssessmentResult,quiz:QuizSummary,catalog:CourseLesson[],progress:PlanProgress,review:CourseLesson|null){
 const batch=selectPersonalizedBatch(assessment,quiz,catalog,progress);
 const first=review||batch.plan.find(lesson=>!progress[lesson.id]?.practiced)||batch.plan[0]||null;
 const done=batch.plan.filter(lesson=>progress[lesson.id]?.practiced).length;
 return {...batch,first,done,total:batch.plan.length,reviewing:batch.finished||Boolean(review)};
}
