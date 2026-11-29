/** Pure self-study quiz state; independent of Live, AI and course grading. */
export type SelfStudyQuestion = {
 id:string;
 prompt:string;
 options:readonly string[];
 correctIndex:number;
 explanationZh:string;
 explanationEn:string;
};
export type SelfStudyQuizState = {index:number;answers:Record<string,number>};
export function createQuizState():SelfStudyQuizState{return {index:0,answers:{}}}
export function validateQuiz(questions:readonly SelfStudyQuestion[]):boolean{
 const ids=new Set<string>();
 return questions.length>0&&questions.every(q=>{
  if(!/^[a-z0-9][a-z0-9_-]*$/.test(q.id)||ids.has(q.id))return false;
  ids.add(q.id);
  const options=q.options.map(value=>value.trim().toLowerCase());
  return Boolean(q.prompt.trim()&&q.explanationZh.trim()&&q.explanationEn.trim())&&
   options.length>=2&&options.every(Boolean)&&new Set(options).size===options.length&&
   Number.isInteger(q.correctIndex)&&q.correctIndex>=0&&q.correctIndex<options.length;
 });
}
export function answerQuiz(state:SelfStudyQuizState,questions:readonly SelfStudyQuestion[],questionId:string,option:number):SelfStudyQuizState{
 const question=questions[state.index];
 if(!question||question.id!==questionId||Object.hasOwn(state.answers,questionId)||
    !Number.isInteger(option)||option<0||option>=question.options.length)return state;
 return {...state,answers:{...state.answers,[questionId]:option}};
}
export function advanceQuiz(state:SelfStudyQuizState,questions:readonly SelfStudyQuestion[],questionId:string):SelfStudyQuizState{
 const question=questions[state.index];
 if(!question||question.id!==questionId||!Object.hasOwn(state.answers,questionId))return state;
 return {...state,index:state.index+1};
}
export function quizResult(state:SelfStudyQuizState,questions:readonly SelfStudyQuestion[]){
 const answered=questions.filter(q=>Object.hasOwn(state.answers,q.id));
 return {total:questions.length,answered:answered.length,correct:answered.filter(q=>state.answers[q.id]===q.correctIndex).length,
  incorrect:answered.filter(q=>state.answers[q.id]!==q.correctIndex).map(q=>q.id)};
}

/** Retry only questions answered incorrectly; preserve original IDs and explanations. */
export function incorrectQuizQuestions(state:SelfStudyQuizState,questions:readonly SelfStudyQuestion[]){
 const ids=new Set(quizResult(state,questions).incorrect);
 return questions.filter(question=>ids.has(question.id));
}
